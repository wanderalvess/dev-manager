// Regras puras dos casos do fluxo "Testar pela issue" (sem rede nem disco), para o serviço ficar pequeno e testável.
import type { IssueRunCase, IssueRunVersion } from './issueRun';

const CYCLE_KEY_RE = /^[A-Z][A-Z0-9_]*-C\d+$/;
const VERSION_RE = /^\d+(\.\d+){2,3}$/;

/** Cópia do objeto sem as chaves dadas (evita desestruturar só para descartar, o que o lint aponta como variável não usada). */
export function omitKeys<T extends object, K extends keyof T>(obj: T, ...keys: K[]): Omit<T, K> {
  return Object.fromEntries(Object.entries(obj).filter(([k]) => !(keys as string[]).includes(k))) as Omit<T, K>;
}

/** Chaves em maiúsculas, sem vazias nem repetidas, na ordem em que vieram. */
export function normalizeCaseKeys(keys: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of keys) {
    const key = String(raw ?? '').trim().toUpperCase();
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

/** Chave do ciclo em maiúsculas; '' limpa; `null` quando o formato não é PROJ-C123. */
export function parseCycleKey(raw: string): string | null {
  const key = (raw ?? '').trim().toUpperCase();
  if (!key) return '';
  return CYCLE_KEY_RE.test(key) ? key : null;
}

export const isValidRunVersion = (v: IssueRunVersion): boolean => !!v && typeof v.version === 'string' && VERSION_RE.test(v.version);

/** Ex.: "Versão 38.0.0.172 (rotina 316)", que vai no campo ambiente da evidência. */
export function environmentLabel(version?: IssueRunVersion): string | undefined {
  if (!version?.version) return undefined;
  return `Versão ${version.version}${version.routine ? ` (rotina ${version.routine})` : ''}`;
}

/** Junta os casos vinculados à issue aos que já estão no fluxo: nada some, nada é desmarcado e nada se repete. */
export function mergeIssueCases(existing: readonly IssueRunCase[], found: readonly { key: string; name: string }[]): IssueRunCase[] {
  const merged = [...existing];
  for (const item of found) {
    const key = String(item.key ?? '').trim().toUpperCase();
    if (!key || merged.some((c) => c.key === key)) continue;
    merged.push({ key, name: item.name || key, selected: false });
  }
  return merged;
}

/** Marca em cada caso se ele está no ciclo; `caseKeys` ausente (ciclo ilegível ou removido) deixa o campo indefinido. */
export function markInCycle(cases: readonly IssueRunCase[], caseKeys: readonly string[] | undefined): IssueRunCase[] {
  const inside = caseKeys ? new Set(caseKeys.map((k) => k.toUpperCase())) : null;
  return cases.map((c) => (inside ? { ...c, inCycle: inside.has(c.key) } : omitKeys(c, 'inCycle')));
}

export function cycleMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Não foi possível ler o ciclo no Zephyr.';
}
