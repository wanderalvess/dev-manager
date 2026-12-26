import { Columns3, Copy, FileCode2, FileSearch, FileUp, GitCompareArrows, Hash, Info, Plus, Star, TableProperties, Workflow } from 'lucide-react';
import type { DbObjectType } from '../../../../../shared/types';
import type { DatabaseTableActions } from '../../../hooks/database/useDatabaseTableActions';
import type { DbMenuEntry } from '../DbContextMenu';

const HAS_ROWS = new Set<DbObjectType>(['TABLE', 'VIEW', 'MATERIALIZED VIEW', 'SYNONYM']);

/** Ações do botão direito na lateral. View e sinônimo só leem; procedure, trigger e afins só têm nome e código. */
export function tableMenuEntries(
  name: string,
  type: DbObjectType,
  actions: DatabaseTableActions,
  favorites?: { isFavorite: (table: string) => boolean; toggle: (table: string) => void }
): DbMenuEntry[] {
  const isTable = type === 'TABLE';
  const entries: DbMenuEntry[] = [];

  if (HAS_ROWS.has(type)) {
    entries.push({ label: 'Ver dados', icon: TableProperties, hint: 'Consulta as primeiras 100 linhas', onSelect: () => actions.viewData(name) });
    entries.push({ label: 'Contar registros', icon: Hash, onSelect: () => actions.countRows(name) });
  }
  if (isTable) {
    entries.push({ label: 'Inserir registro...', icon: Plus, hint: 'Formulário com as colunas da tabela', onSelect: () => actions.insertRecord(name) });
    entries.push({ label: 'Importar CSV ou Excel...', icon: FileUp, hint: 'Confere o arquivo antes e grava tudo ou nada', onSelect: () => actions.importFile(name) });
  }
  entries.push({ label: isTable ? 'Descrever tabela' : 'Ver definição', icon: Info, onSelect: () => actions.describe(name, type) });
  if (isTable) entries.push({ label: 'Diagrama das tabelas ligadas...', icon: Workflow, hint: 'Para quem ela aponta e quem aponta para ela', onSelect: () => actions.openDiagram(name) });
  entries.push({ label: 'Onde aparece no código...', icon: FileSearch, hint: 'Procedures, packages, triggers e views que citam este nome', onSelect: () => actions.findInCode(name) });
  if (isTable) {
    entries.push({ label: 'Comparar com outra base ou filial...', icon: GitCompareArrows, hint: 'Mostra o que muda nesta tabela entre dois lados, sem gravar nada', onSelect: () => actions.compare(name) });
    entries.push({ label: 'Comparar estrutura com outra base...', icon: Columns3, hint: 'Colunas, chave primária e índices que mudam entre dois bancos', onSelect: () => actions.compareStructure(name) });
  }
  if (isTable && favorites) {
    entries.push({ label: favorites.isFavorite(name) ? 'Tirar das favoritas' : 'Fixar nas favoritas', icon: Star, onSelect: () => favorites.toggle(name) });
  }

  if (HAS_ROWS.has(type)) {
    entries.push({ section: 'Gerar SQL no editor' });
    entries.push({ label: 'SELECT com as colunas', icon: FileCode2, onSelect: () => void actions.generateSql(name, 'select') });
    if (isTable) {
      const hint = 'Ao executar, o editor pergunta o valor de cada :COLUNA';
      entries.push({ label: 'INSERT', icon: FileCode2, hint, onSelect: () => void actions.generateSql(name, 'insert') });
      entries.push({ label: 'UPDATE', icon: FileCode2, hint, onSelect: () => void actions.generateSql(name, 'update') });
      entries.push({ label: 'DELETE', icon: FileCode2, hint, onSelect: () => void actions.generateSql(name, 'delete') });
    }
  }

  entries.push({ section: 'Copiar' });
  entries.push({ label: 'Nome', icon: Copy, onSelect: () => void actions.copyName(name) });
  if (HAS_ROWS.has(type)) entries.push({ label: 'Lista de colunas', icon: Copy, onSelect: () => void actions.copyColumns(name) });
  entries.push({ label: 'DDL', icon: Copy, hint: 'Comando que cria este objeto', onSelect: () => void actions.copyDdl(name, type) });
  return entries;
}
