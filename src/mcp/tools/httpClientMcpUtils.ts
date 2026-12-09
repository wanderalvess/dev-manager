import { maskSecrets } from '../../shared/authLockoutAnalysis';
import type { HttpResponseData } from '../../shared/httpClientTypes';
import { wtaToken, type RunnerSettings } from '../../main/services/apiScenarios/apiWtaAuth';

export type McpHttpAuthMode = 'none' | 'bearer' | 'settings-wta';

export type McpHttpAuthResult =
  | { ok: true; token?: string; cookie?: string; secrets: string[] }
  | { ok: false; error: string };

export async function resolveHttpClientAuth(
  authMode: McpHttpAuthMode | undefined,
  token: string | undefined,
  settings: RunnerSettings
): Promise<McpHttpAuthResult> {
  const mode = authMode ?? (token ? 'bearer' : 'none');
  if (mode === 'none') return { ok: true, secrets: [] };
  if (mode === 'bearer') {
    if (!token) return { ok: false, error: 'Informe o token para autenticação Bearer.' };
    return { ok: true, token, secrets: [token] };
  }
  if (token) return { ok: false, error: 'Não informe token manual com authMode settings-wta.' };

  const secrets: string[] = [];
  const settingsToken = await wtaToken(settings, () => {}, secrets);
  if (!settingsToken) {
    return { ok: false, error: 'Não foi possível autenticar com as credenciais WTA das Configurações.' };
  }
  if (!secrets.includes(settingsToken)) secrets.push(settingsToken);
  return { ok: true, token: settingsToken, cookie: `suukie=${settingsToken}`, secrets };
}

export function sanitizeHttpClientResponse(result: HttpResponseData, secrets: string[]): HttpResponseData {
  const safe = structuredClone(result);
  const redactText = (text: string) => {
    if (secrets.some((secret) => secret.length > 0 && text === secret)) return '***';
    return maskSecrets(text, secrets, Math.max(text.length, 1), true);
  };
  const sensitiveHeader = /^(authorization|proxy-authorization|cookie|set-cookie)$/i;
  const sensitiveJsonKey = /^(access_?token|refresh_?token|id_?token|token|jwt|password|passwd|secret|authorization|proxy-authorization|cookie|set-cookie|credential|api[_-]?key)$/i;
  const redactJson = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(redactJson);
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [key, sensitiveJsonKey.test(key) ? '***' : redactJson(entry)])
      );
    }
    if (typeof value === 'string') {
      return secrets.some((secret) => secret.length > 0 && value === secret) ? '***' : redactText(value);
    }
    return value;
  };
  const redactBody = (text: string) => {
    const masked = redactText(text);
    try {
      const parsed = JSON.parse(masked);
      const redacted = redactJson(parsed);
      return JSON.stringify(redacted) === JSON.stringify(parsed) ? masked : JSON.stringify(redacted);
    } catch {
      return masked;
    }
  };

  if (safe.requestSnapshot) {
    const request = safe.requestSnapshot;
    request.url = redactText(request.url);
    if (request.name) request.name = redactText(request.name);
    for (const header of request.headers ?? []) {
      header.value = sensitiveHeader.test(header.key) ? '***' : redactText(header.value);
    }
    for (const param of request.params ?? []) param.value = redactText(param.value);
    if (request.body?.raw) request.body.raw = redactBody(request.body.raw);
    for (const field of request.body?.formData ?? []) field.value = redactText(field.value);
    if (request.auth?.token) request.auth.token = '***';
    if (request.auth?.password) request.auth.password = '***';
  }

  safe.headers = Object.fromEntries(
    Object.entries(safe.headers).map(([name, value]) => [name, sensitiveHeader.test(name) ? '***' : redactText(value)])
  );
  safe.body = redactBody(safe.body);
  if (safe.error) safe.error = redactText(safe.error);
  return safe;
}
