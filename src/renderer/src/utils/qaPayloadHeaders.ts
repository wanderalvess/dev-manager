/** Cabeçalhos que carregam credencial: só valem enquanto a janela está aberta, nunca vão para o disco. */
const SENSITIVE_HEADER = /auth|cookie|token|secret|password|passwd|senha|credential|session|jwt|signature|api[-_]?key|apikey|access[-_]?key|subscription[-_]?key/i;

export const isSensitiveHeader = (name: string): boolean => SENSITIVE_HEADER.test(name);

/**
 * Texto dos cabeçalhos pronto para guardar, sem as credenciais. Texto que não é um objeto JSON vira vazio: não dá
 * para saber o que há nele.
 */
export function headersTextForStorage(headersText: string): string {
  try {
    const parsed: unknown = JSON.parse(headersText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return '';
    const kept = Object.entries(parsed).filter(([name]) => !isSensitiveHeader(name));
    return kept.length ? JSON.stringify(Object.fromEntries(kept), null, 2) : '';
  } catch {
    return '';
  }
}

export interface StoredApiPayloadConfig {
  url: string;
  method: 'GET' | 'POST';
  headersText: string;
  jsonPath: string;
}

export const serializeApiPayloadConfig = (config: StoredApiPayloadConfig): string =>
  JSON.stringify({ ...config, headersText: headersTextForStorage(config.headersText) });

/** Lê o que foi guardado, já limpo: versões antigas gravavam o token junto. Null quando não há nada aproveitável. */
export function parseStoredApiPayloadConfig(raw: string | null): StoredApiPayloadConfig | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const { url, method, headersText, jsonPath } = parsed as Record<string, unknown>;
    return {
      url: typeof url === 'string' ? url : '',
      method: method === 'POST' ? 'POST' : 'GET',
      headersText: headersTextForStorage(typeof headersText === 'string' ? headersText : ''),
      jsonPath: typeof jsonPath === 'string' ? jsonPath : ''
    };
  } catch {
    return null;
  }
}

/** O texto pode ser usado como payload? */
export function isValidJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}
