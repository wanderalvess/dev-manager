import React, { useState } from 'react';
import { Crosshair, Info, RotateCw, TableProperties } from 'lucide-react';
import type { TableDiagramState } from '../../../hooks/database/useTableDiagram';
import { MAX_TABLES } from '../../../utils/tableDiagram';
import { sizeLabel, type RecordLink } from '../../../utils/tableRelations';
import { SideListSearch } from '../../ui/SideList';
import { linkHint } from '../grid/linkMenuEntries';

interface DiagramNeighborsProps {
  diagram: TableDiagramState;
  onViewData: (table: string) => void;
  onDescribe: (table: string) => void;
}

const MAX_LISTED = 200;

/** Vizinhas da tabela escolhida: marcar põe no desenho, desmarcar tira. */
export const DiagramNeighbors: React.FC<DiagramNeighborsProps> = ({ diagram, onViewData, onDescribe }) => {
  const { focus, root, neighbors, placed, index, childrenRead } = diagram;
  const [search, setSearch] = useState('');
  const [showEmpty, setShowEmpty] = useState(false);
  if (!focus) return null;

  const onScreen = new Set(placed.map((p) => p.table));
  const term = search.trim().toUpperCase();
  const everything = [...neighbors.parents, ...neighbors.children];
  const emptyCount = everything.filter((l) => l.rows === 0 && !onScreen.has(l.table)).length;
  const visible = (links: RecordLink[]) => links.filter((l) => (showEmpty || l.rows !== 0 || onScreen.has(l.table)) && l.table.toUpperCase().includes(term));
  const groups = [
    { title: 'Aponta para', links: visible(neighbors.parents), side: 1 as const },
    { title: 'Usada por', links: visible(neighbors.children), side: -1 as const }
  ];
  const readError = diagram.readErrorOf(focus);
  const action = 'flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-foreground hover:bg-muted cursor-pointer';

  return (
    <aside aria-label={`Vizinhas de ${focus}`} className="flex w-80 shrink-0 flex-col gap-2 min-h-0">
      <div>
        <h3 className="font-mono text-xs font-semibold text-foreground break-all select-text">{focus}</h3>
        <p className="text-2xs text-muted-foreground">{sizeLabel(index?.rowEstimates[focus] ?? null)}, segundo as estatísticas do banco</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => onViewData(focus)} className={action}>
          <TableProperties className="w-3 h-3" /> Ver dados
        </button>
        <button type="button" onClick={() => onDescribe(focus)} className={action}>
          <Info className="w-3 h-3" /> Descrever
        </button>
        {focus !== root && (
          <button type="button" onClick={() => diagram.restart(focus)} title="Refaz o diagrama a partir desta tabela" className={action}>
            <Crosshair className="w-3 h-3" /> Começar por ela
          </button>
        )}
      </div>

      {readError && (
        <p role="alert" className="text-xs text-danger whitespace-pre-wrap select-text">
          Não deu para ler as colunas: {readError}{' '}
          <button type="button" onClick={() => diagram.retryColumns(focus)} className="underline cursor-pointer">
            Tentar de novo
          </button>
        </p>
      )}

      <SideListSearch value={search} onChange={setSearch} placeholder="Filtrar vizinhas" />
      {emptyCount > 0 && (
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
          <input type="checkbox" checked={showEmpty} onChange={(e) => setShowEmpty(e.target.checked)} className="accent-primary" />
          {emptyCount === 1 ? 'Mostrar 1 vazia' : `Mostrar as ${emptyCount} vazias`}
        </label>
      )}
      {diagram.isFull && <p className="text-xs text-warning">Limite de {MAX_TABLES} tabelas no desenho. Tire uma para pôr outra.</p>}

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {groups.map(({ title, links, side }) => (
          <section key={title}>
            <h4 className="mb-1 text-xs font-semibold text-foreground">
              {title} <span className="font-normal text-muted-foreground">({links.length})</span>
            </h4>
            {side === -1 && childrenRead?.error && (
              <p role="alert" className="text-xs text-danger whitespace-pre-wrap select-text">
                Não deu para procurar pela coluna: {childrenRead.error}
              </p>
            )}
            {side === -1 && !childrenRead ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <RotateCw className="w-3 h-3 animate-spin text-primary" /> Procurando...
              </p>
            ) : (
              links.length === 0 && <p className="text-xs text-muted-foreground">{term ? 'Nenhuma com esse nome.' : 'Nenhuma encontrada.'}</p>
            )}
            <ul>
              {links.slice(0, MAX_LISTED).map((link) => {
                const checked = onScreen.has(link.table);
                return (
                  <li key={`${link.table}:${link.match.map((m) => m.from + m.column).join()}`}>
                    <label title={linkHint(link)} className="flex items-start gap-2 rounded px-1.5 py-1 hover:bg-muted/50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={link.table === root || (!checked && diagram.isFull)}
                        onChange={() => diagram.toggle(link.table, side)}
                        className="mt-0.5 accent-primary"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-mono text-xs text-foreground">{link.table}</span>
                        <span className="block truncate text-2xs text-muted-foreground">
                          {link.match.map((m) => (side === 1 ? m.from : m.column)).join(', ')} · {sizeLabel(link.rows)}
                          {link.origin === 'guessed' ? ' · pelo nome' : ''}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            {links.length > MAX_LISTED && <p className="text-2xs text-muted-foreground">Mostrando {MAX_LISTED} de {links.length}. Use o filtro.</p>}
          </section>
        ))}
      </div>
    </aside>
  );
};
