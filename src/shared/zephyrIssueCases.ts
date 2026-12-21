import { CYCLE_CASES_MAX } from './evidenceCaseSteps';

/** Caso de teste do Zephyr vinculado a uma issue do Jira. */
export interface ZephyrIssueCase {
  key: string;
  name: string;
}

/** Casos do Zephyr vinculados a uma issue, na ordem que o Zephyr devolveu e sem repetir. */
export interface ZephyrIssueCases {
  issueKey: string;
  cases: ZephyrIssueCase[];
}

const CASE_KEY_RE = /^[A-Z][A-Z0-9_]*-T\d+$/;

/** A lista pode vir pura ou dentro de um objeto, conforme a versão do Zephyr; aceita os envelopes conhecidos. */
const LIST_KEYS = ['values', 'testCases', 'testcases', 'items', 'results'] as const;

function listOf(body: unknown): unknown[] {
  if (Array.isArray(body)) return body;
  if (body && typeof body === 'object') {
    for (const key of LIST_KEYS) {
      const inner = (body as Record<string, unknown>)[key];
      if (Array.isArray(inner)) return inner;
    }
  }
  return [];
}

/**
 * Lê a resposta de `GET /issuelink/{issue}/testcases`. Aceita lista de chaves, lista de objetos (`key` ou
 * `testCaseKey`, com `name` opcional) ou a lista dentro de um envelope. Descarta o que não é chave de caso
 * (PROJETO-T123) e respeita o mesmo teto de casos da importação de ciclo.
 */
export function parseZephyrIssueCases(body: unknown): ZephyrIssueCase[] {
  const out: ZephyrIssueCase[] = [];
  const seen = new Set<string>();
  for (const item of listOf(body)) {
    const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const raw = typeof item === 'string' ? item : (obj.key ?? obj.testCaseKey);
    const key = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
    if (!CASE_KEY_RE.test(key) || seen.has(key)) continue;
    seen.add(key);
    const name = typeof obj.name === 'string' ? obj.name.replace(/\s+/g, ' ').trim() : '';
    out.push({ key, name: name || key });
    if (out.length >= CYCLE_CASES_MAX) break;
  }
  return out;
}

/** Id do resultado criado no Zephyr (`{ id: 123 }`), necessário para anexar os prints a ele. */
export function parseZephyrResultId(body: unknown): number | undefined {
  const first = Array.isArray(body) ? body[0] : body;
  const raw = first && typeof first === 'object' ? (first as Record<string, unknown>).id : undefined;
  const id = typeof raw === 'string' && /^\d+$/.test(raw.trim()) ? Number(raw) : raw;
  return typeof id === 'number' && Number.isInteger(id) && id > 0 ? id : undefined;
}
