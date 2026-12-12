import { HttpEnvironment, HttpRequestItem } from '../../../shared/types';

const VARIABLE_PATTERN = /\{\{\s*([a-zA-Z0-9_$-]+)\s*\}\}/g;

/** Variáveis que o backend preenche a cada envio (compatíveis com o Postman). */
export const DYNAMIC_VARIABLES = ['$randomInt', '$timestamp', '$isoDate', '$uuid', '$guid'];

export type TemplateSegmentKind = 'text' | 'resolved' | 'missing' | 'dynamic';

export interface TemplateSegment {
  kind: TemplateSegmentKind;
  /** Texto a exibir: o valor da variável quando resolvida, o trecho original nos demais casos. */
  text: string;
  /** Nome da variável (ausente em `text`). */
  name?: string;
}

export function environmentToVariableMap(env?: HttpEnvironment): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const v of env?.variables ?? []) {
    if (v.enabled && v.key.trim()) vars[v.key.trim()] = v.value;
  }
  return vars;
}

/** Variável definida mas vazia conta como ausente: a URL sairia quebrada do mesmo jeito. */
function hasValue(vars: Record<string, string>, name: string): boolean {
  return Object.prototype.hasOwnProperty.call(vars, name) && vars[name] !== '';
}

/** Quebra um texto com `{{variavel}}` em trechos, dizendo quais variáveis têm valor no ambiente. */
export function splitTemplate(input: string, vars: Record<string, string>): TemplateSegment[] {
  const segments: TemplateSegment[] = [];
  let last = 0;
  for (const match of (input || '').matchAll(VARIABLE_PATTERN)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ kind: 'text', text: input.slice(last, index) });
    const name = match[1];
    if (DYNAMIC_VARIABLES.includes(name)) segments.push({ kind: 'dynamic', text: match[0], name });
    else if (hasValue(vars, name)) segments.push({ kind: 'resolved', text: vars[name], name });
    else segments.push({ kind: 'missing', text: match[0], name });
    last = index + match[0].length;
  }
  if (last < (input || '').length) segments.push({ kind: 'text', text: input.slice(last) });
  return segments;
}

export function hasVariables(input: string): boolean {
  return splitTemplate(input, {}).some((s) => s.kind !== 'text');
}

/** Nomes das variáveis usadas na requisição (URL, params, headers, body e auth) que o ambiente não preenche. */
export function findMissingVariables(request: HttpRequestItem, vars: Record<string, string>): string[] {
  const texts: string[] = [request.url];
  for (const item of [...(request.params ?? []), ...(request.headers ?? []), ...(request.body?.formData ?? [])]) {
    if (item.enabled) texts.push(item.key, item.value);
  }
  if (request.body?.mode === 'raw-json' || request.body?.mode === 'raw-text') texts.push(request.body.raw ?? '');
  if (request.auth?.type === 'bearer') texts.push(request.auth.token ?? '');
  if (request.auth?.type === 'basic') texts.push(request.auth.username ?? '', request.auth.password ?? '');

  const missing = new Set<string>();
  for (const text of texts) {
    for (const segment of splitTemplate(text, vars)) {
      if (segment.kind === 'missing' && segment.name) missing.add(segment.name);
    }
  }
  return [...missing];
}

export function isSecretVariableName(name: string): boolean {
  return /senha|password|secret|token|api[-_]?key/i.test(name);
}
