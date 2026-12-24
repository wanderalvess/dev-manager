import { describe, expect, it, vi } from 'vitest';
import type { DatabaseTableActions } from '../../../hooks/database/useDatabaseTableActions';
import { tableMenuEntries } from './tableMenuEntries';

const actions = {
  viewData: vi.fn(), countRows: vi.fn(), insertRecord: vi.fn(), generateSql: vi.fn(), insertText: vi.fn(),
  copyName: vi.fn(), copyColumns: vi.fn(), copyDdl: vi.fn(), describe: vi.fn()
} as unknown as DatabaseTableActions;

const labels = (type: Parameters<typeof tableMenuEntries>[1]) =>
  tableMenuEntries('X', type, actions).flatMap((e) => ('label' in e ? [e.label] : []));

describe('menu da tabela na lateral', () => {
  it('tabela tem leitura, gravação e cópia', () => {
    expect(labels('TABLE')).toEqual([
      'Ver dados', 'Contar registros', 'Inserir registro...', 'Descrever tabela', 'SELECT com as colunas', 'INSERT', 'UPDATE', 'DELETE', 'Nome', 'Lista de colunas', 'DDL'
    ]);
  });

  it('view só lê; procedure só tem nome e código', () => {
    expect(labels('VIEW')).toEqual(['Ver dados', 'Contar registros', 'Ver definição', 'SELECT com as colunas', 'Nome', 'Lista de colunas', 'DDL']);
    expect(labels('PROCEDURE')).toEqual(['Ver definição', 'Nome', 'DDL']);
  });

  it('copiar o DDL usa o tipo do objeto', () => {
    const ddl = tableMenuEntries('PRC_X', 'PROCEDURE', actions).find((e) => 'label' in e && e.label === 'DDL');
    if (ddl && 'onSelect' in ddl) ddl.onSelect();
    expect(actions.copyDdl).toHaveBeenCalledWith('PRC_X', 'PROCEDURE');
  });
});
