import React, { useState } from 'react';
import type { DbCompareChange } from '../../../../../shared/databaseCompareTypes';
import { compareText, type CompareEntry } from '../../../utils/compareView';

const PAGE = 200;
const CHANGES_SHOWN = 6;
const CELL = 'px-2.5 py-1.5 align-top font-mono text-xs';

interface CompareEntriesTableProps {
  entries: CompareEntry[];
  matchColumns: string[];
  selected: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
  convertIsoDates: boolean;
}

export const ValueCell: React.FC<{ value: unknown; side: 'source' | 'target'; convertIsoDates: boolean }> = ({ value, side, convertIsoDates }) => {
  const text = compareText(value, convertIsoDates);
  return (
    <td className={`${CELL} ${side === 'source' ? 'bg-success/10' : 'bg-warning/10'} text-foreground`}>
      <span className={`line-clamp-3 break-all select-text ${value === null || value === '' ? 'italic text-muted-foreground' : ''}`} title={text.length > 80 ? text.slice(0, 2000) : undefined}>
        {text}
      </span>
    </td>
  );
};

/** Uma amostra do que a linha que falta no destino traz, sem repetir a chave. */
const preview = (entry: CompareEntry, matchColumns: string[], convertIsoDates: boolean): string =>
  Object.entries(entry.row ?? {})
    .filter(([name]) => !matchColumns.includes(name))
    .slice(0, 4)
    .map(([name, value]) => `${name} = ${compareText(value, convertIsoDates).slice(0, 40)}`)
    .join(', ');

/** Lista das diferenças de uma tabela: a chave e, em cada linha, só as colunas que mudaram. */
export const CompareEntriesTable: React.FC<CompareEntriesTableProps> = ({ entries, matchColumns, selected, onToggle, onToggleAll, convertIsoDates }) => {
  const [limit, setLimit] = useState(PAGE);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const selectable = entries.filter((e) => e.kind !== 'onlyTarget');
  const allSelected = selectable.length > 0 && selectable.every((e) => selected.has(e.id));
  const shown = entries.slice(0, limit);

  const renderEntry = (entry: CompareEntry) => {
    const label = entry.key.map((v) => compareText(v, convertIsoDates)).join(' · ');
    const isOpen = expanded.has(entry.id);
    const changes: Array<DbCompareChange | null> = entry.kind === 'different' ? (isOpen ? entry.changes : entry.changes.slice(0, CHANGES_SHOWN)) : [null];
    const hidden = entry.changes.length - CHANGES_SHOWN;
    const span = changes.length + (hidden > 0 ? 1 : 0);
    const head = (
      <>
        <td rowSpan={span} className="w-9 px-2.5 py-1.5 align-top">
          {entry.kind !== 'onlyTarget' && (
            <input type="checkbox" checked={selected.has(entry.id)} onChange={() => onToggle(entry.id)} aria-label={`Marcar ${label}`} className="accent-primary cursor-pointer" />
          )}
        </td>
        <td rowSpan={span} className={`${CELL} break-all text-foreground select-text`}>{label}</td>
      </>
    );
    return (
      <tbody key={entry.id} className="border-t border-border">
        {changes.map((change, i) => (
          <tr key={change?.column ?? 'only'}>
            {i === 0 && head}
            {change ? (
              <>
                <td className={`${CELL} break-all text-muted-foreground`}>{change.column}</td>
                <ValueCell value={change.source} side="source" convertIsoDates={convertIsoDates} />
                <ValueCell value={change.target} side="target" convertIsoDates={convertIsoDates} />
              </>
            ) : (
              <td colSpan={3} className="px-2.5 py-1.5 text-xs text-muted-foreground">
                {entry.kind === 'onlySource' ? 'Falta no destino' : 'Só existe no destino'}
                {entry.kind === 'onlySource' && <span className="ml-2 font-mono break-all">{preview(entry, matchColumns, convertIsoDates)}</span>}
              </td>
            )}
          </tr>
        ))}
        {hidden > 0 && (
          <tr>
            <td colSpan={3} className="px-2.5 py-1">
              <button
                type="button"
                onClick={() => setExpanded((prev) => new Set(isOpen ? [...prev].filter((id) => id !== entry.id) : [...prev, entry.id]))}
                className="text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                {isOpen ? 'Mostrar menos colunas' : `Mostrar mais ${hidden} ${hidden === 1 ? 'coluna' : 'colunas'}`}
              </button>
            </td>
          </tr>
        )}
      </tbody>
    );
  };

  return (
    <>
      <table className="w-full table-fixed border-collapse text-left">
        <colgroup>
          <col className="w-9" />
          <col className="w-[28%]" />
          <col className="w-[18%]" />
          <col />
          <col />
        </colgroup>
        <thead className="sticky top-0 z-10 bg-card text-xs text-muted-foreground">
          <tr>
            <th className="px-2.5 py-1.5">
              {selectable.length > 0 && <input type="checkbox" checked={allSelected} onChange={onToggleAll} aria-label="Marcar todas as linhas da lista" className="accent-primary cursor-pointer" />}
            </th>
            <th className="px-2.5 py-1.5 font-medium break-all">{matchColumns.join(' · ')}</th>
            <th className="px-2.5 py-1.5 font-medium">Coluna</th>
            <th className="px-2.5 py-1.5 font-medium">Origem</th>
            <th className="px-2.5 py-1.5 font-medium">Destino</th>
          </tr>
        </thead>
        {shown.map(renderEntry)}
      </table>
      {entries.length > limit && (
        <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="w-full py-2 text-xs font-medium text-primary hover:bg-primary/10 cursor-pointer">
          Mostrar mais linhas ({(entries.length - limit).toLocaleString('pt-BR')} restantes)
        </button>
      )}
    </>
  );
};
