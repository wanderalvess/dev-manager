import { readJsonPath } from '../../shared/scenarioSummaryTable';

/** Rótulo mostrado no lugar do valor quando o campo não existe na resposta. */
export const MISSING_FIELD = '(ausente)';

const MAX_AUTO_FIELDS = 15;

interface BodyLike {
  status: number;
  body: string;
  error?: string;
}

/** "$.data.itens[0].lote" e "data.itens[0].lote" são o mesmo caminho; vazios e repetidos saem. */
export function normalizeFieldPaths(fields: readonly string[] | undefined): string[] {
  const paths = (fields ?? [])
    .map((field) => (typeof field === 'string' ? field.trim().replace(/^\$\.?/, '') : ''))
    .filter(Boolean);
  return [...new Set(paths)];
}

/** Último nome do caminho, sem o índice: "data.itens[0].lote" vira "lote". */
export function fieldLabel(path: string): string {
  return path.replace(/\[\d+\]/g, '').split('.').filter(Boolean).pop() ?? path;
}

export function parseJsonBody(body: string | undefined): unknown {
  if (!body) return undefined;
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

/** Valor de cada campo na resposta (JSON); `undefined` quando o corpo não é JSON. */
export function readFields(body: string | undefined, fields: readonly string[]): Record<string, unknown> | undefined {
  const parsed = parseJsonBody(body);
  if (parsed === undefined) return undefined;
  return Object.fromEntries(fields.map((path) => {
    const value = readJsonPath(parsed, path);
    return [path, value === undefined ? MISSING_FIELD : value];
  }));
}

/** Resposta enxuta da prova: o status e só os campos testados. Sem JSON legível, devolve `undefined` (o chamador mostra a resposta inteira). */
export function focusApiResponse(response: BodyLike | undefined, fields: readonly string[]): string | undefined {
  if (!response || !fields.length) return undefined;
  const values = readFields(response.body, fields);
  if (!values) return undefined;
  return JSON.stringify({ status: response.status, campos: values, ...(response.error ? { erro: response.error } : {}) }, null, 2);
}

function flatten(value: unknown, path: string, out: Map<string, unknown>): void {
  if (Array.isArray(value) && value.length) {
    value.forEach((item, index) => flatten(item, `${path}[${index}]`, out));
  } else if (value && typeof value === 'object' && Object.keys(value).length) {
    for (const [key, item] of Object.entries(value)) flatten(item, path ? `${path}.${key}` : key, out);
  } else if (path) {
    out.set(path, value);
  }
}

/** Caminhos (folhas do JSON) cujo valor mudou entre a resposta de antes e a de depois, na ordem em que aparecem. */
export function diffJsonFields(before: unknown, after: unknown, limit = MAX_AUTO_FIELDS): string[] {
  const left = new Map<string, unknown>();
  const right = new Map<string, unknown>();
  flatten(before, '', left);
  flatten(after, '', right);
  const paths = [...new Set([...left.keys(), ...right.keys()])];
  // Chave com "." ou "[" no nome não se relê pelo caminho (viraria "(ausente) → (ausente)"): fica de fora e o corpo completo mostra.
  const readable = (path: string): boolean =>
    (!left.has(path) || readJsonPath(before, path) === left.get(path)) && (!right.has(path) || readJsonPath(after, path) === right.get(path));
  return paths
    .filter((path) => !left.has(path) || !right.has(path) || JSON.stringify(left.get(path)) !== JSON.stringify(right.get(path)))
    .filter(readable)
    .slice(0, limit);
}

const clip = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export function displayValue(value: unknown): string {
  if (value === undefined) return MISSING_FIELD;
  return clip(typeof value === 'string' ? value : JSON.stringify(value), 120);
}
