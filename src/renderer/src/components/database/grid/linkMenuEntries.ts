import { ExternalLink, ListTree, RotateCw } from 'lucide-react';
import type { GridLinks } from '../../../hooks/database/useRecordLinks';
import { canFollow, type RecordLink } from '../../../utils/tableRelations';
import type { DbMenuEntry } from '../DbContextMenu';

const MAX_PARENTS = 3;

export function linkHint(link: RecordLink): string {
  const on = link.match.map((m) => (m.column === m.from ? m.column : `${m.from} = ${link.table}.${m.column}`)).join(' e ');
  return link.origin === 'declared' ? `Chave estrangeira do banco: ${on}` : `Ligação pelo nome da coluna (o banco não declara a chave): ${on}`;
}

/** Itens do botão direito que levam da célula ao registro ligado e às tabelas que usam o valor. */
export function linkMenuEntries(links: GridLinks, column: string, row: Record<string, unknown>): DbMenuEntry[] {
  const value = row[column];
  if (value === null || value === undefined || value === '') return [];
  const section = { section: 'Registro ligado' };

  if (links.status === 'loading') return [section, { label: 'Lendo as chaves do banco...', icon: RotateCw, disabled: true, onSelect: () => undefined }];
  if (links.status === 'error') {
    return [section, { label: 'Ler as chaves do banco de novo', icon: RotateCw, hint: links.error ?? undefined, onSelect: () => void links.retry() }];
  }

  const entries: DbMenuEntry[] = links
    .parentsOf(column)
    .filter((link) => canFollow(link, row))
    .slice(0, MAX_PARENTS)
    .map((link) => ({ label: `Abrir em ${link.table}`, icon: ExternalLink, hint: linkHint(link), onSelect: () => links.open(link, row) }));
  if (links.hasUsage(column)) {
    entries.push({ label: 'Ver tabelas que usam este valor...', icon: ListTree, onSelect: () => links.showUsage(column, row) });
  }
  return entries.length > 0 ? [section, ...entries] : [];
}
