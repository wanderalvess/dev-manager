import { describe, expect, it, vi } from 'vitest';
import type { DatabaseTableActions } from '../../../hooks/database/useDatabaseTableActions';
import { tableMenuEntries } from './tableMenuEntries';

const actions = {
  viewData: vi.fn(), countRows: vi.fn(), insertRecord: vi.fn(), generateSql: vi.fn(), insertText: vi.fn(),
  copyName: vi.fn(), copyColumns: vi.fn(), copyDdl: vi.fn(), describe: vi.fn(), compare: vi.fn(), compareStructure: vi.fn(), importFile: vi.fn(), findInCode: vi.fn()
} as unknown as DatabaseTableActions;

const labels = (type: Parameters<typeof tableMenuEntries>[1]) =>
  tableMenuEntries('X', type, actions).flatMap((e) => ('label' in e ? [e.label] : []));

describe('menu da tabela na lateral', () => {
  it('tabela tem leitura, gravação e cópia', () => {
    expect(labels('TABLE')).toEqual([
      'Ver dados', 'Contar registros', 'Inserir registro...', 'Importar CSV ou Excel...', 'Descrever tabela', 'Diagrama das tabelas ligadas...', 'Onde aparece no código...', 'Comparar com outra base ou filial...', 'Comparar estrutura com outra base...', 'SELECT com as colunas', 'INSERT', 'UPDATE', 'DELETE', 'Nome', 'Lista de colunas', 'DDL'
    ]);
  });

  it('view só lê; procedure só tem nome e código', () => {
    expect(labels('VIEW')).toEqual(['Ver dados', 'Contar registros', 'Ver definição', 'Onde aparece no código...', 'SELECT com as colunas', 'Nome', 'Lista de colunas', 'DDL']);
    expect(labels('PROCEDURE')).toEqual(['Ver definição', 'Onde aparece no código...', 'Nome', 'DDL']);
  });

  it('copiar o DDL usa o tipo do objeto', () => {
    const ddl = tableMenuEntries('PRC_X', 'PROCEDURE', actions).find((e) => 'label' in e && e.label === 'DDL');
    if (ddl && 'onSelect' in ddl) ddl.onSelect();
    expect(actions.copyDdl).toHaveBeenCalledWith('PRC_X', 'PROCEDURE');
  });
});

describe('favoritas no menu', () => {
  it('fixa ou tira, só em tabela', () => {
    const toggle = vi.fn();
    const favorites = { isFavorite: (t: string) => t === 'PCPEDC', toggle };
    const find = (name: string, type: Parameters<typeof tableMenuEntries>[1]) =>
      tableMenuEntries(name, type, actions, favorites).find((e) => 'label' in e && e.label.includes('favoritas'));
    const fixed = find('PCPEDC', 'TABLE');
    expect(fixed).toMatchObject({ label: 'Tirar das favoritas' });
    expect(find('PCMOV', 'TABLE')).toMatchObject({ label: 'Fixar nas favoritas' });
    expect(find('VW_X', 'VIEW')).toBeUndefined();
    if (fixed && 'label' in fixed) fixed.onSelect();
    expect(toggle).toHaveBeenCalledWith('PCPEDC');
  });
});
