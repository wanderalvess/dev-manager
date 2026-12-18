/**
 * Mascara dados pessoais (LGPD) antes que saiam do Hub: para um provedor de IA, para o retorno das tools MCP
 * e para arquivos de histórico/evidência em disco.
 *
 * Duas frentes, porque nenhuma sozinha basta:
 *  - por FORMATO, no texto: CPF e CNPJ (com dígito verificador válido), e-mail e telefone brasileiro;
 *  - por NOME DO CAMPO, em objetos: colunas e chaves que carregam pessoa (CGCENT, EMAIL, TELENT, CLIENTE...),
 *    porque um nome próprio não tem formato que uma regex reconheça.
 *
 * É redução de risco, não anonimização: um nome digitado em texto livre passa. Por isso o texto do aviso
 * ao usuário deve dizer isso.
 */

export type PiiMaskingScope = 'ai' | 'mcp' | 'storage';

/** Verdadeiro quando o destino deve ser mascarado: ligado por padrão, só `false` explícito desliga. */
export function isPiiMaskingOn(settings: { piiMasking?: { ai?: boolean; mcp?: boolean; storage?: boolean } } | null | undefined, scope: PiiMaskingScope): boolean {
  return settings?.piiMasking?.[scope] !== false;
}

export const MASK_CPF = '[CPF]';
export const MASK_CNPJ = '[CNPJ]';
export const MASK_EMAIL = '[EMAIL]';
export const MASK_PHONE = '[TELEFONE]';
export const MASK_FIELD = '[DADO PESSOAL]';

function digitsOf(s: string): number[] {
  return s.replace(/\D/g, '').split('').map(Number);
}

/** Valida os dois dígitos verificadores de um CPF (rejeita sequências repetidas como 111.111.111-11). */
export function isValidCpf(raw: string): boolean {
  const d = digitsOf(raw);
  if (d.length !== 11 || d.every((n) => n === d[0])) return false;
  for (const len of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += d[i] * (len + 1 - i);
    const check = ((sum * 10) % 11) % 10;
    if (check !== d[len]) return false;
  }
  return true;
}

/** Valida os dois dígitos verificadores de um CNPJ. */
export function isValidCnpj(raw: string): boolean {
  const d = digitsOf(raw);
  if (d.length !== 14 || d.every((n) => n === d[0])) return false;
  for (const len of [12, 13]) {
    const weights = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < len; i++) sum += d[i] * weights[i];
    const rest = sum % 11;
    const check = rest < 2 ? 0 : 11 - rest;
    if (check !== d[len]) return false;
  }
  return true;
}

// CNPJ antes de CPF: um CNPJ formatado contém uma sequência que poderia casar como CPF.
const CNPJ_RE = /(?<![\d.\-/])\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}(?![\d])/g;
const CPF_RE = /(?<![\d.\-/])\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?![\d])/g;
// Não casa usuário:senha@host de uma URL (credencial, tratada por quem redige segredos), só endereço de e-mail.
const EMAIL_RE = /(?<!https?:\/\/[^\s@]*)[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
// Só telefones com marca de telefone (DDD entre parênteses, +55 ou hífen no formato local): 10-11 dígitos
// soltos são código de pedido, nota, valor... e mascará-los estragaria o diagnóstico.
const PHONE_RE = /(?:\+55[\s-]?)?\(\d{2}\)\s?9?\d{4}-?\d{4}|\+55[\s-]?\d{2}[\s-]?9?\d{4}[\s-]?\d{4}|(?<![\d-])\d{2}\s9?\d{4}-\d{4}(?![\d-])|(?<![\d-])9?\d{4}-\d{4}(?![\d-])/g;

export interface MaskStats {
  cpf: number;
  cnpj: number;
  email: number;
  phone: number;
}

/** Mascara dados pessoais reconhecíveis pelo formato dentro de um texto. */
export function maskPersonalText(text: string, stats?: MaskStats): string {
  if (!text) return text;
  let out = text.replace(EMAIL_RE, () => {
    if (stats) stats.email++;
    return MASK_EMAIL;
  });
  out = out.replace(CNPJ_RE, (m) => {
    if (!isValidCnpj(m)) return m;
    if (stats) stats.cnpj++;
    return MASK_CNPJ;
  });
  out = out.replace(CPF_RE, (m) => {
    if (!isValidCpf(m)) return m;
    if (stats) stats.cpf++;
    return MASK_CPF;
  });
  out = out.replace(PHONE_RE, () => {
    if (stats) stats.phone++;
    return MASK_PHONE;
  });
  return out;
}

/**
 * Nomes de campo que guardam pessoa (colunas do Winthor e chaves comuns de payload). Comparação sem acento,
 * sem maiúscula e sem separador. Vale para o campo inteiro, não para pedaço: "clienteId" não casa.
 */
const PERSONAL_KEY_RE =
  /^(cpf\w*|cnpj\w*|cgc\w*|email\w*|mail|tel\w*|fone\w*|celular\w*|whats\w*|nome\w*|cliente|fantasia|razao\w*|contato\w*|ender\w*|logradouro|bairro|cep\w*|rg|datanasc\w*|nascimento|mae|pai)$/;

function normalizeKey(key: string): string {
  return key
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function isPersonalKey(key: string): boolean {
  return PERSONAL_KEY_RE.test(normalizeKey(key));
}

const MAX_DEPTH = 40;

/**
 * Copia profunda com dados pessoais mascarados: strings passam por `maskPersonalText` e valores de campos
 * pessoais (ver `isPersonalKey`) são trocados inteiros. Não altera a entrada.
 */
export function maskPersonalData<T>(value: T, options: { byKey?: boolean } = {}): T {
  return walk(value, 0, options.byKey !== false) as T;
}

/** Só por formato (CPF, CNPJ, e-mail, telefone): nome e endereço ficam. Para guardar resposta que o QA compara campo a campo. */
export function maskPersonalFormats<T>(value: T): T {
  return maskPersonalData(value, { byKey: false });
}

/** Texto que é um JSON (corpo de resposta, rawJson) é lido e mascarado por campo; o resto, só por formato. */
function maskString(text: string, depth: number, byKey: boolean): string {
  const t = text.trim();
  if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
    try {
      return JSON.stringify(walk(JSON.parse(t), depth + 1, byKey));
    } catch {
      /* não era JSON: cai no mascaramento por formato */
    }
  }
  return maskPersonalText(text);
}

function walk(value: unknown, depth: number, byKey: boolean): unknown {
  if (value == null || depth > MAX_DEPTH) return value;
  if (typeof value === 'string') return maskString(value, depth, byKey);
  if (Array.isArray(value)) return value.map((v) => walk(v, depth + 1, byKey));
  if (typeof value === 'object') {
    if (value instanceof Date || (typeof Buffer !== 'undefined' && Buffer.isBuffer(value))) return value;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (byKey && isPersonalKey(k) && v != null && typeof v !== 'object') out[k] = MASK_FIELD;
      else out[k] = walk(v, depth + 1, byKey);
    }
    return out;
  }
  return value;
}

/** Tipos Oracle cujo valor pode ser texto livre (nome, endereço...). Número e data seguem visíveis. */
const TEXT_BIND_TYPE_RE = /CHAR|CLOB|STRING|TEXT/i;

/** Troca literais de texto ('...') de um SQL por `'?'`, sem mexer em números nem em nomes de coluna. */
export function maskSqlStringLiterals(sql: string): string {
  return sql.replace(/'(?:[^']|'')*'/g, "'?'");
}

/**
 * Mascara o retorno do Statement Tracer: o valor dos binds de texto e os literais de texto do SQL
 * (`sqlText`, `interpolatedSql`, `sql`). O nome, a posição e o tipo do bind continuam, que é o que serve
 * para diagnosticar. Depois passa pelo mascaramento geral.
 */
export function maskTracerResult<T>(value: T): T {
  return maskPersonalData(walkTracer(value, 0)) as T;
}

function walkTracer(value: unknown, depth: number): unknown {
  if (value == null || depth > MAX_DEPTH || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => walkTracer(v, depth + 1));
  const src = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const isBind = 'value' in src && 'name' in src && ('datatype' in src || 'position' in src);
  for (const [k, v] of Object.entries(src)) {
    if (isBind && k === 'value' && typeof v === 'string' && (src.datatype == null || TEXT_BIND_TYPE_RE.test(String(src.datatype)))) {
      out[k] = MASK_FIELD;
    } else if ((k === 'sqlText' || k === 'interpolatedSql' || k === 'sql') && typeof v === 'string') {
      out[k] = maskSqlStringLiterals(v);
    } else {
      out[k] = walkTracer(v, depth + 1);
    }
  }
  return out;
}
