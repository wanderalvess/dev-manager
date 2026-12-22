import React, { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { KbLinksState } from '../../hooks/docs/useKbLinks';
import type { DocsSection } from '../../utils/docsAreas';
import {
  countByStatus,
  DIVERGENCE_STATUS_LABEL,
  filterPairs,
  sortPairs,
  type DivergenceFilter
} from '../../utils/kbDivergenceView';
import { KbDivergencePairCard } from './KbDivergencePairCard';

const FILTERS: DivergenceFilter[] = ['all', 'diverges', 'review', 'aligned'];

/** Divergências entre a documentação gerada do código das APIs e as páginas do TDN. */
export const KbDivergencePanel: React.FC<{ links: KbLinksState; onGo: (section: DocsSection) => void }> = ({ links, onGo }) => {
  const { report, isLoading } = links;
  const [filter, setFilter] = useState<DivergenceFilter>('all');

  const pairs = useMemo(() => sortPairs(report?.pairs ?? []), [report]);
  const counts = useMemo(() => countByStatus(pairs), [pairs]);
  const visible = filterPairs(pairs, filter);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      {report && pairs.length > 0 && (
        <div role="tablist" aria-label="Filtrar por status" className="inline-flex self-start rounded-lg border border-border bg-muted/40 p-0.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                filter === f ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {f === 'all' ? `Todos (${pairs.length})` : `${DIVERGENCE_STATUS_LABEL[f]} (${counts[f]})`}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
        {isLoading && !report && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Buscando as divergências...
          </div>
        )}
        {report && pairs.length === 0 && (
          <div className="cockpit-panel rounded-xl p-5 border border-border bg-card text-xs text-muted-foreground">
            Nada para comparar ainda: nenhum documento de código está ligado a uma página do TDN.{' '}
            <button type="button" onClick={() => onGo('links')} className="font-semibold text-primary hover:underline cursor-pointer">Ligar páginas →</button>
          </div>
        )}
        {visible.map((pair) => (
          <KbDivergencePairCard key={`${pair.code.id}|${pair.tdn.id}`} pair={pair} />
        ))}
        {report && report.unlinkedCodeCount > 0 && (
          <details className="rounded-xl border border-border bg-card px-4 py-3">
            <summary className="text-xs text-muted-foreground cursor-pointer">
              {report.unlinkedCodeCount} documento(s) de código sem página do TDN ligada (nada a comparar)
            </summary>
            <ul className="mt-2 space-y-0.5 text-2xs font-mono text-muted-foreground">
              {report.unlinkedCode.map((id) => (
                <li key={id}>{id}</li>
              ))}
            </ul>
            {report.unlinkedCodeCount > report.unlinkedCode.length && (
              <p className="mt-1 text-2xs text-muted-foreground">Mostrando {report.unlinkedCode.length} de {report.unlinkedCodeCount}.</p>
            )}
          </details>
        )}
      </div>
    </div>
  );
};
