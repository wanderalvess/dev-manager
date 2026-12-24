import React from 'react';
import { Code2, Database, Globe } from 'lucide-react';
import type { TimeBudgetData, SpanTierCategory } from '../../utils/apmUiUtils';
import type { DetailTab } from './apmTypes';

export interface ApmTimeBudgetPanelProps {
  timeBudget: TimeBudgetData;
  hasSqlTab: boolean;
  tierFilter: SpanTierCategory | 'ALL';
  onSelectTab: (tab: DetailTab) => void;
  /** Clicar na camada já escolhida volta a mostrar todas. */
  onToggleTier: (tier: SpanTierCategory) => void;
}

/** Onde o tempo do trace foi gasto; cada camada também filtra a cascata. */
export const ApmTimeBudgetPanel: React.FC<ApmTimeBudgetPanelProps> = ({
  timeBudget, hasSqlTab, tierFilter, onSelectTab, onToggleTier
}) => {
  const tiers = [
    { tier: 'http', label: 'HTTP', icon: Globe, pct: timeBudget.httpPct, ms: timeBudget.httpMs, spans: timeBudget.httpSpansCount, bar: 'bg-info', text: 'text-info' },
    { tier: 'java', label: 'Java', icon: Code2, pct: timeBudget.javaPct, ms: timeBudget.javaMs, spans: timeBudget.javaSpansCount, bar: 'bg-primary', text: 'text-primary' },
    { tier: 'jdbc', label: 'JDBC', icon: Database, pct: timeBudget.jdbcPct, ms: timeBudget.jdbcMs, spans: timeBudget.jdbcSpansCount, bar: 'bg-warning', text: 'text-warning' }
  ] as const;

  return (
    <div className="px-3.5 py-2.5 border-b border-border flex flex-col gap-2 shrink-0 text-xs">
      <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden flex" aria-hidden="true">
        {tiers.map(({ tier, pct, bar }) =>
          pct > 0 ? (
            <div
              key={tier}
              style={{ width: `${pct}%` }}
              className={`${bar} h-full ${tierFilter !== 'ALL' && tierFilter !== tier ? 'opacity-30' : ''}`}
            />
          ) : null
        )}
      </div>
      <div role="group" aria-label="Filtrar por camada" className="flex flex-wrap items-center gap-1">
        {tiers.map(({ tier, label, icon: Icon, pct, ms, spans, text }) => (
          <button
            key={tier}
            type="button"
            aria-pressed={tierFilter === tier}
            title={`${spans} ${spans === 1 ? 'span' : 'spans'}. Clique para destacar só esta camada.`}
            onClick={() => onToggleTier(tier)}
            className={`h-7 px-2 rounded-lg border flex items-center gap-1.5 tabular-nums transition-colors cursor-pointer ${
              tierFilter === tier ? 'bg-primary/15 border-primary/40 text-foreground' : 'border-border hover:bg-muted text-foreground'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${text}`} aria-hidden="true" />
            {label} <strong>{pct}%</strong>
            <span className="text-muted-foreground">{ms} ms</span>
          </button>
        ))}
        {timeBudget.hasDbBottleneck && hasSqlTab && (
          <button
            type="button"
            onClick={() => onSelectTab('sql')}
            className="ml-auto text-warning font-semibold hover:underline cursor-pointer"
          >
            A maior parte foi no banco: ver SQL
          </button>
        )}
      </div>
    </div>
  );
};
