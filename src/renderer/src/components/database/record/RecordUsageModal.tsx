import React, { useEffect, useMemo, useState } from 'react';
import { RotateCw, Search } from 'lucide-react';
import type { DatabaseConnectionConfig, DbTablesResult } from '../../../../../shared/types';
import { canFollow, canSearchByName, usageLinks, type RecordLink, type RelationIndex } from '../../../utils/tableRelations';
import { formatFilterValueLabel } from '../../../utils/resultsGridUtils';
import { Modal } from '../../ui/Modal';
import { linkHint } from '../grid/linkMenuEntries';

interface RecordUsageModalProps {
  connection: DatabaseConnectionConfig;
  index: RelationIndex;
  table: string | null;
  column: string;
  row: Record<string, unknown>;
  onOpen: (link: RecordLink, row: Record<string, unknown>) => void;
  onClose: () => void;
}

const sizeLabel = (rows: number | null): string => {
  if (rows === null) return 'tamanho desconhecido';
  return rows === 0 ? 'vazia' : `${rows.toLocaleString('pt-BR')} ${rows === 1 ? 'linha' : 'linhas'}`;
};

/** Tabelas ligadas ao valor de uma célula: as que têm chave estrangeira para ele e as que têm coluna de mesmo nome. */
export const RecordUsageModal: React.FC<RecordUsageModalProps> = ({ connection, index, table, column, row, onOpen, onClose }) => {
  const byName = canSearchByName(index, column);
  const [sameName, setSameName] = useState<DbTablesResult | null>(byName ? null : { tables: [] });
  const [search, setSearch] = useState('');
  const [showEmpty, setShowEmpty] = useState(false);

  useEffect(() => {
    if (!byName) return undefined;
    let cancelled = false;
    const read = window.electronAPI?.listDbTablesWithColumn?.(connection, column) ?? Promise.resolve({ tables: [] });
    read
      .catch((err): DbTablesResult => ({ tables: [], error: err instanceof Error ? err.message : String(err) }))
      .then((result) => !cancelled && setSameName(result));
    return () => {
      cancelled = true;
    };
  }, [byName, connection, column]);

  const all = useMemo(
    () => usageLinks(index, table, column, sameName?.tables ?? []).filter((link) => canFollow(link, row)),
    [index, table, column, sameName, row]
  );
  const emptyCount = all.filter((l) => l.rows === 0).length;
  const term = search.trim().toUpperCase();
  const visible = all.filter((l) => (showEmpty || l.rows !== 0) && l.table.toUpperCase().includes(term));
  const groups = [
    { title: 'Com chave estrangeira no banco', links: visible.filter((l) => l.origin === 'declared') },
    { title: `Com uma coluna ${column}`, links: visible.filter((l) => l.origin === 'guessed') }
  ].filter((g) => g.links.length > 0);

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={`Tabelas ligadas a ${column} = ${formatFilterValueLabel(row[column])}`}
    >
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">Clique em uma para abrir, em outra aba, os registros dela com este valor.</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="relative flex-1 min-w-48">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              data-autofocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar tabelas..."
              aria-label="Filtrar tabelas"
              className="w-full rounded-md border border-input bg-background pl-8 pr-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary"
            />
          </div>
          {emptyCount > 0 && (
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
              <input type="checkbox" checked={showEmpty} onChange={(e) => setShowEmpty(e.target.checked)} className="accent-primary" />
              Mostrar as {emptyCount} vazias
            </label>
          )}
        </div>

        {sameName?.error && (
          <p role="alert" className="text-xs text-danger whitespace-pre-wrap select-text">
            Não deu para procurar pela coluna: {sameName.error}
          </p>
        )}

        <div className="h-[52vh] overflow-y-auto space-y-4 pr-1">
          {groups.map((group) => (
            <section key={group.title}>
              <h3 className="mb-1.5 text-xs font-semibold text-foreground">
                {group.title} <span className="font-normal text-muted-foreground">({group.links.length})</span>
              </h3>
              <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                {group.links.map((link) => (
                  <li key={`${link.table}:${link.match.map((m) => m.column).join()}`}>
                    <button
                      type="button"
                      onClick={() => onOpen(link, row)}
                      title={linkHint(link)}
                      className="w-full rounded-md border border-border bg-card px-2.5 py-1.5 text-left hover:bg-accent focus:bg-accent focus:outline-hidden cursor-pointer"
                    >
                      <span className="block truncate font-mono text-xs text-foreground">{link.table}</span>
                      <span className="block truncate text-2xs text-muted-foreground">{sizeLabel(link.rows)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!sameName ? (
            <p className="p-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <RotateCw className="w-3.5 h-3.5 animate-spin text-primary" /> Procurando tabelas com a coluna {column}...
            </p>
          ) : (
            groups.length === 0 && (
              <p className="p-6 text-center text-xs text-muted-foreground">
                {all.length === 0
                  ? 'Nenhuma outra tabela ligada a este valor.'
                  : term
                    ? 'Nenhuma tabela com esse nome.'
                    : 'Só há tabelas vazias. Marque a opção acima para vê-las.'}
              </p>
            )
          )}
        </div>
        <p className="text-2xs text-muted-foreground">O tamanho é o da tabela inteira, segundo as estatísticas do banco.</p>
      </div>
    </Modal>
  );
};
