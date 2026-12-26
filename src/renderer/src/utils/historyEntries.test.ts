import { describe, expect, it } from 'vitest';
import type { ExecutionHistoryItem } from './dbPageTypes';
import { HISTORY_LIMIT, HISTORY_MAX_CHARS, HISTORY_MAX_ITEM_CHARS, addHistoryEntry, filterHistory, groupHistoryByDay, hasSecret } from './historyEntries';

const item = (over: Partial<ExecutionHistoryItem>): ExecutionHistoryItem => ({
  id: over.sql ?? 'x', sql: 'SELECT 1 FROM DUAL', connectionId: 'c1', connectionName: 'Base A', timestamp: '10:00:00', at: '2026-12-25T13:00:00.000Z', success: true, timeMs: 3, ...over
});

describe('addHistoryEntry', () => {
  it('repetir na mesma conexão sobe o item; em outra conexão é outro', () => {
    const first = [item({ sql: 'A' }), item({ sql: 'B' })];
    expect(addHistoryEntry(first, item({ sql: 'B', timeMs: 9 })).map((h) => [h.sql, h.timeMs])).toEqual([['B', 9], ['A', 3]]);
    expect(addHistoryEntry(first, item({ sql: 'B', connectionId: 'c2' }))).toHaveLength(3);
  });

  it('respeita o limite de itens e de tamanho, tirando os mais antigos', () => {
    const full = Array.from({ length: HISTORY_LIMIT }, (_, i) => item({ sql: `S${i}` }));
    const next = addHistoryEntry(full, item({ sql: 'novo' }));
    expect(next).toHaveLength(HISTORY_LIMIT);
    expect(next[0].sql).toBe('novo');
    const big = Array.from({ length: 6 }, (_, i) => item({ sql: String(i).repeat(HISTORY_MAX_ITEM_CHARS) }));
    expect(addHistoryEntry(big, item({ sql: 'novo' }))).toHaveLength(HISTORY_MAX_CHARS / HISTORY_MAX_ITEM_CHARS);
  });

  it('script enorme não expulsa os outros comandos', () => {
    const list = [item({ sql: 'A' })];
    expect(addHistoryEntry(list, item({ sql: 'x'.repeat(HISTORY_MAX_ITEM_CHARS + 1) }))).toBe(list);
  });

  it('não guarda comando com senha no texto', () => {
    expect(addHistoryEntry([], item({ sql: 'CREATE USER A IDENTIFIED BY segredo' }))).toEqual([]);
    expect(hasSecret("ALTER ROLE a WITH PASSWORD 'x'")).toBe(true);
    expect(hasSecret('SELECT PASSWORD FROM T')).toBe(false);
  });
});

describe('filterHistory', () => {
  const list = [
    item({ sql: 'SELECT * FROM PCPEDC WHERE NUMPED = 1' }),
    item({ sql: 'UPDATE PCPEDC SET OBS = 1', success: false, error: 'ORA-00054: recurso ocupado' }),
    item({ sql: 'SELECT * FROM PCCLIENT', connectionId: 'c2', connectionName: 'Base B' }),
    item({ sql: 'SELECT 9', connectionId: undefined, connectionName: 'Base B' })
  ];
  const all = { search: '', connection: null, onlyErrors: false };

  it('procura todas as palavras no comando e no erro', () => {
    expect(filterHistory(list, { ...all, search: 'pcpedc numped' })).toHaveLength(1);
    expect(filterHistory(list, { ...all, search: 'ocupado' })).toHaveLength(1);
    expect(filterHistory(list, all)).toHaveLength(4);
  });

  it('filtra pela conexão, pelo nome nos itens antigos, e pelos erros', () => {
    expect(filterHistory(list, { ...all, connection: { id: 'c2', name: 'Base B' } })).toHaveLength(2);
    expect(filterHistory(list, { ...all, onlyErrors: true })).toHaveLength(1);
  });
});

describe('groupHistoryByDay', () => {
  it('separa hoje, ontem, a data e o que não tem data', () => {
    const now = new Date(2026, 11, 25, 10);
    const at = (d: number) => new Date(2026, 11, d, 9).toISOString();
    const groups = groupHistoryByDay([item({ sql: '1', at: at(25) }), item({ sql: 'velho', at: undefined }), item({ sql: '2', at: at(24) }), item({ sql: '3', at: at(1) })], now);
    expect(groups.map((g) => g.label.replace(/^.*?, /, ''))).toEqual(['Hoje', 'Ontem', '01/12/2026', 'Sem data']);
    expect(groups[3].items[0].sql).toBe('velho');
  });
});
