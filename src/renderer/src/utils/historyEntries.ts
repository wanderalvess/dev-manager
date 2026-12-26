import type { ExecutionHistoryItem } from './dbPageTypes';

export const HISTORY_LIMIT = 300;
/** O armazenamento do navegador é pequeno e dividido com o resto do Hub. */
export const HISTORY_MAX_CHARS = 1_000_000;
/** Um script enorme expulsaria todos os outros comandos: ele fica de fora, e já costuma estar num arquivo. */
export const HISTORY_MAX_ITEM_CHARS = 200_000;

/** Comando que carrega senha no texto (`CREATE USER ... IDENTIFIED BY`, `PASSWORD '...'`): não pode ficar gravado. */
export const hasSecret = (sql: string): boolean => /\bIDENTIFIED\s+BY\b|\bPASSWORD\s*(=\s*)?'/i.test(sql);

const sameRun = (a: ExecutionHistoryItem, b: ExecutionHistoryItem) => a.sql === b.sql && (a.connectionId ?? a.connectionName) === (b.connectionId ?? b.connectionName);

/** Põe a execução no topo. Repetir o mesmo comando na mesma conexão só atualiza a data; em outra conexão é outro item. */
export function addHistoryEntry(history: ExecutionHistoryItem[], item: ExecutionHistoryItem): ExecutionHistoryItem[] {
  if (hasSecret(item.sql) || item.sql.length > HISTORY_MAX_ITEM_CHARS) return history;
  const kept: ExecutionHistoryItem[] = [];
  let chars = 0;
  for (const entry of [item, ...history.filter((h) => !sameRun(h, item))]) {
    chars += entry.sql.length + (entry.error?.length ?? 0);
    if (kept.length === HISTORY_LIMIT || chars > HISTORY_MAX_CHARS) break;
    kept.push(entry);
  }
  return kept;
}

export interface HistoryFilter {
  search: string;
  /** Só desta conexão; vazio mostra todas. */
  connection: { id: string; name: string } | null;
  onlyErrors: boolean;
}

/** Item antigo não guardava o id da conexão: nesse caso vale o nome. */
export const ranOn = (item: ExecutionHistoryItem, connection: { id: string; name: string }): boolean =>
  item.connectionId ? item.connectionId === connection.id : item.connectionName === connection.name;

/** Todas as palavras da busca precisam aparecer no comando ou no erro, em qualquer ordem. */
export function filterHistory(history: ExecutionHistoryItem[], { search, connection, onlyErrors }: HistoryFilter): ExecutionHistoryItem[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return history.filter((item) => {
    if (onlyErrors && item.success) return false;
    if (connection && !ranOn(item, connection)) return false;
    const text = `${item.sql} ${item.error ?? ''}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Agrupa por dia, do mais recente para o mais antigo. O que foi gravado antes de existir a data fica no fim. */
export function groupHistoryByDay(history: ExecutionHistoryItem[], now = new Date()): Array<{ label: string; items: ExecutionHistoryItem[] }> {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const groups = new Map<string, { label: string; items: ExecutionHistoryItem[] }>();
  for (const item of history) {
    const at = item.at ? new Date(item.at) : null;
    const key = at ? dayKey(at) : 'sem-data';
    if (!groups.has(key)) {
      const label = !at ? 'Sem data' : key === dayKey(now) ? 'Hoje' : key === dayKey(yesterday) ? 'Ontem' : at.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
      groups.set(key, { label, items: [] });
    }
    groups.get(key)!.items.push(item);
  }
  const undated = groups.get('sem-data');
  if (undated) {
    groups.delete('sem-data');
    groups.set('sem-data', undated);
  }
  return [...groups.values()];
}
