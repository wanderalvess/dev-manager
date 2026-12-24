import { describe, expect, it, vi } from 'vitest';
import type { GridLinks } from '../../../hooks/database/useRecordLinks';
import type { RecordLink } from '../../../utils/tableRelations';
import { linkMenuEntries } from './linkMenuEntries';

const link = (table: string): RecordLink => ({ table, match: [{ column: 'CODCLI', from: 'CODCLI' }], origin: 'guessed', rows: 1 });
const make = (over: Partial<GridLinks> = {}): GridLinks => ({
  status: 'ready', error: null, retry: vi.fn(), parentsOf: () => [], hasUsage: () => false, showUsage: vi.fn(), open: vi.fn(), ...over
});
const labels = (links: GridLinks, row: Record<string, unknown>) => linkMenuEntries(links, 'CODCLI', row).map((e) => ('section' in e ? `[${e.section}]` : e.label));

describe('linkMenuEntries', () => {
  it('mostra os três destinos mais prováveis e quem usa o valor', () => {
    const links = make({ parentsOf: () => ['PCCLIENT', 'B', 'C', 'D'].map(link), hasUsage: () => true });
    expect(labels(links, { CODCLI: 7 })).toEqual(['[Registro ligado]', 'Abrir em PCCLIENT', 'Abrir em B', 'Abrir em C', 'Ver tabelas que usam este valor...']);
  });

  it('sem valor ou sem ligação, não acrescenta nada', () => {
    expect(labels(make({ parentsOf: () => [link('PCCLIENT')] }), { CODCLI: null })).toEqual([]);
    expect(labels(make(), { CODCLI: 7 })).toEqual([]);
  });

  it('avisa enquanto lê o catálogo e deixa tentar de novo depois de uma falha', () => {
    expect(labels(make({ status: 'loading' }), { CODCLI: 7 })).toEqual(['[Registro ligado]', 'Lendo as chaves do banco...']);
    const failed = make({ status: 'error', error: 'ORA-00942' });
    const entry = linkMenuEntries(failed, 'CODCLI', { CODCLI: 7 })[1];
    if ('section' in entry) throw new Error('esperava um item');
    expect(entry.hint).toBe('ORA-00942');
    entry.onSelect();
    expect(failed.retry).toHaveBeenCalled();
  });
});
