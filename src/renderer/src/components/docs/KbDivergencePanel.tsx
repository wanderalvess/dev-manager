import React, { useMemo, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { useKbDivergences } from '../../hooks/docs/useKbDivergences';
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
export const KbDivergencePanel: React.FC = () => {
  const { report, isLoading, error, reload } = useKbDivergences();
  const [filter, setFilter] = useState<DivergenceFilter>('all');

  const pairs = useMemo(() => sortPairs(report?.pairs ?? []), [report]);
  const counts = useMemo(() => countByStatus(pairs), [pairs]);
  const visible = filterPairs(pairs, filter);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <p className="text-xs text-muted-foreground flex-1 min-w-[240px]">
          Compara cada documento de código com a página do TDN ligada a ele, pelos nomes de rotas, campos e tabelas (não pelo
          sentido do texto). Confira os itens apontados antes de concluir que algo está errado.
        </p>
        <button
          type="button"
          onClick={() => void reload()}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-foreground cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>

      {report && (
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
        {error && <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive">{error}</div>}
        {report && pairs.length === 0 && (
          <div className="cockpit-panel rounded-xl p-5 border border-border bg-card text-xs text-muted-foreground">
            Nenhum par ligado ainda. Ligue documentos de código a páginas do TDN no <code className="font-mono">related-map.yml</code> do
            prompt-hub e importe de novo.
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
