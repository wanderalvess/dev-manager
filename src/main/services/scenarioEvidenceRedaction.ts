import { maskSecrets } from '../../shared/authLockoutAnalysis';
import type { ApiScenarioRunResult } from '../../shared/apiScenarioTypes';
import { maskPersonalText } from '../../shared/personalDataMasker';

type ApiRequest = ApiScenarioRunResult['request'];
type ApiResponse = NonNullable<ApiScenarioRunResult['response']>;

export interface ApiEvidenceSource {
  request: ApiRequest;
  response?: ApiResponse;
}

export interface ApiEvidenceRedactor {
  sanitizeText(value: string): string;
  sanitizeBody(body: string): string;
  sanitizeRequest(request: ApiRequest): ApiRequest;
  sanitizeResponse(response?: ApiResponse): ApiResponse | undefined;
}

const SENSITIVE_PAIR_PATTERN = /(["']?)([a-z][\w.-]*)\1(\s*[:=]\s*)("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s,;&}\]]+)/gi;
const SENSITIVE_LABEL = String.raw`(?:auth|authorization|cookie|credential|credentials|jwt|password|passwd|pwd|secret|sig|signature|token|session(?:[_-]?(?:id|token|key))?|sid|api[_ -]?key)`;

function isSensitiveName(name: string): boolean {
  const normalized = name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^a-z0-9]+/gi, '_').toLowerCase();
  const credentialName = /(?:^|_)(?:auth|authorization|cookie|credential|credentials|jwt|password|passwd|pwd|secret|sig|signature|token|api_key)(?:_|$)/.test(normalized);
  const sessionName = /(?:^|_)(?:session_id|session_token|session_key|session|sid)$/.test(normalized);
  return credentialName || sessionName;
}

function redactSensitiveQueryParameters(url: string): string {
  const start = url.indexOf('?');
  if (start < 0) return url;
  const hash = url.indexOf('#', start);
  const end = hash < 0 ? url.length : hash;
  const query = url.slice(start + 1, end).split('&').map((part) => {
    const equal = part.indexOf('=');
    if (equal < 0) return part;
    let name = part.slice(0, equal);
    try {
      name = decodeURIComponent(name.replace(/\+/g, ' '));
    } catch {
      name = part.slice(0, equal);
    }
    return isSensitiveName(name) ? `${part.slice(0, equal + 1)}***` : part;
  }).join('&');
  return `${url.slice(0, start + 1)}${query}${url.slice(end)}`;
}

function createTextRedactor(secrets: readonly string[]): (value: string) => string {
  return (value) => {
    const shortSafe = secrets.filter((secret) => secret.length < 4).reduce((text, secret) => {
      if (secret.length < 3) return text === secret ? '***' : text;
      const escaped = secret.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return text.replace(new RegExp(`(^|[^A-Za-z0-9_])${escaped}(?=$|[^A-Za-z0-9_])`, 'g'), '$1***');
    }, value);
    const withLabeledShortSecrets = secrets.filter((secret) => secret.length < 3).reduce((text, secret) => {
      if (text === secret) return '***';
      const escaped = secret.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const labeledValue = new RegExp(`(\\b${SENSITIVE_LABEL}\\b(?:\\s+(?:is|was)\\s+|\\s*[:=]\\s*|\\s+))(["']?)${escaped}(?=$|[^A-Za-z0-9_])`, 'gi');
      return text.replace(labeledValue, '$1$2***');
    }, shortSafe);
    const masked = maskSecrets(withLabeledShortSecrets, secrets.filter((secret) => secret.length >= 4), Math.max(value.length * 3, 1), true).replace(
      SENSITIVE_PAIR_PATTERN,
      (match, quote: string, name: string, separator: string, raw: string) => {
        if (!isSensitiveName(name)) return match;
        const q = raw[0] === '"' || raw[0] === "'" ? raw[0] : '';
        return `${quote}${name}${quote}${separator}${q}***${q}`;
      }
    );
    return masked.replace(/https?:\/\/[^\s"'<>]+/gi, (url) => {
      const match = url.match(/^(https?:\/\/)([^/?#]*)(.*)$/i);
      if (!match) return url;
      const authority = match[2].includes('@') ? `***:***@${match[2].split('@').pop()}` : match[2];
      return `${match[1]}${authority}${redactSensitiveQueryParameters(match[3])}`;
    });
  };
}

function addSecret(value: unknown, secrets: string[]): void {
  const secret = typeof value === 'string' ? value.trim() : '';
  if (secret && secret !== '***' && !/^(?:bearer|basic)$/i.test(secret)) secrets.push(secret);
}

function collectSensitive(value: unknown, secrets: string[], sensitive = false): void {
  if (Array.isArray(value)) value.forEach((item) => collectSensitive(item, secrets, sensitive));
  else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => collectSensitive(item, secrets, sensitive || isSensitiveName(key)));
  } else if (typeof value === 'string') {
    if (sensitive) {
      addSecret(value, secrets);
      value.split(/[\s;,]+/).forEach((part) => addSecret(part.split('=').pop(), secrets));
    } else {
      let parsed: unknown;
      let isJson = false;
      try {
        parsed = JSON.parse(value);
        isJson = true;
      } catch {
        parsed = undefined;
      }
      if (isJson) {
        collectSensitive(parsed, secrets);
        return;
      }
      value.replace(SENSITIVE_PAIR_PATTERN, (match, _quote: string, key: string, _separator: string, raw: string) => {
        if (isSensitiveName(key)) addSecret(raw.replace(/^["']|["']$/g, ''), secrets);
        return match;
      });
    }
  }
}

function collectSecrets(api: ApiEvidenceSource): string[] {
  const secrets: string[] = [];
  collectSensitive(api.request, secrets);
  collectSensitive(api.response, secrets);
  let url: URL;
  try {
    url = new URL(api.request.url);
  } catch {
    return secrets;
  }
  [url.username, url.password].forEach((part) => {
    addSecret(part, secrets);
    try {
      addSecret(decodeURIComponent(part), secrets);
    } catch {
      addSecret(part, secrets);
    }
  });
  url.searchParams.forEach((value, key) => {
    if (isSensitiveName(key)) addSecret(value, secrets);
  });
  return secrets;
}

function sanitizeJson(value: unknown, sanitizeText: (text: string) => string): unknown {
  if (Array.isArray(value)) return value.map((item) => sanitizeJson(item, sanitizeText));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) =>
      [key, isSensitiveName(key) ? '***' : sanitizeJson(item, sanitizeText)]));
  }
  return typeof value === 'string' ? sanitizeText(value) : value;
}

function sanitizeHeaders(
  headers: Record<string, string> | undefined,
  sanitizeText: (text: string) => string
): Record<string, string> | undefined {
  return headers && Object.fromEntries(Object.entries(headers).map(([key, value]) =>
    [key, isSensitiveName(key) ? '***' : sanitizeText(value)]));
}

let personalMaskingOn: () => boolean = () => true;

/** Quem monta a evidência diz se CPF, e-mail e telefone saem dela (Configurações → Uso & privacidade). Padrão: saem. */
export function configureEvidencePersonalMasking(isOn: () => boolean): void {
  personalMaskingOn = isOn;
}

export function createApiEvidenceRedactor(api: ApiEvidenceSource): ApiEvidenceRedactor {
  // Evidência vai para Jira e relatório: além de segredo, saem CPF, CNPJ, e-mail e telefone (LGPD). Nome de pessoa fica: a prova de QA compara campos.
  const redactSecrets = createTextRedactor(collectSecrets(api));
  const sanitizeText = (value: string) => (personalMaskingOn() ? maskPersonalText(redactSecrets(value)) : redactSecrets(value));
  const sanitizeBody = (body: string) => {
    try {
      return JSON.stringify(sanitizeJson(JSON.parse(body), sanitizeText), null, 2);
    } catch {
      return sanitizeText(body);
    }
  };

  return {
    sanitizeText,
    sanitizeBody,
    sanitizeRequest: (request) => ({
      ...request,
      url: sanitizeText(request.url),
      ...(request.headers ? { headers: sanitizeHeaders(request.headers, sanitizeText) } : {}),
      ...(request.body !== undefined ? { body: sanitizeBody(request.body) } : {})
    }),
    sanitizeResponse: (response) => response && ({
      ...response,
      headers: sanitizeHeaders(response.headers, sanitizeText) ?? {},
      body: sanitizeBody(response.body),
      ...(response.error !== undefined ? { error: sanitizeText(response.error) } : {})
    })
  };
}
