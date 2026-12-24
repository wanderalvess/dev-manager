import React from 'react';
import { ArrowRight, Server } from 'lucide-react';
import { EndpointMetricsSummary } from '../../../../../shared/types';
import { formatDuration, getMethodBadgeClass, latencyTextClass } from '../../../utils/apmUiUtils';
import type { EndpointSortMode } from '../../../utils/apmDashboardUtils';
import { IconButton } from '../../ui/IconButton';

interface ApmDashboardEndpointsPanelProps {
  endpoints: EndpointMetricsSummary[];
  sortMode: EndpointSortMode;
  onSortModeChange: (mode: EndpointSortMode) => void;
  onFilterByEndpoint: (route: string) => void;
}

const SORT_MODES: { mode: EndpointSortMode; label: string }[] = [
  { mode: 'volume', label: 'Mais chamados' },
  { mode: 'slow', label: 'Mais lentos' }
];

export const ApmDashboardEndpointsPanel: React.FC<ApmDashboardEndpointsPanelProps> = ({
  endpoints,
  sortMode,
  onSortModeChange,
  onFilterByEndpoint
}) => (
  <div className="p-4 rounded-xl bg-card border border-border shadow-2xs flex flex-col gap-3 min-w-0">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
        <Server className="w-4 h-4 text-info" aria-hidden="true" />
        Endpoints
      </h2>
      <div role="group" aria-label="Ordem dos endpoints" className="flex items-center p-0.5 rounded-lg bg-muted border border-border text-xs">
        {SORT_MODES.map(({ mode, label }) => (
          <button
            key={mode}
            type="button"
            aria-pressed={sortMode === mode}
            onClick={() => onSortModeChange(mode)}
            className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
              sortMode === mode ? 'bg-card text-foreground font-semibold shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>

    {endpoints.length === 0 ? (
      <p className="text-xs text-muted-foreground py-4 text-center">Nenhum endpoint registrado ainda.</p>
    ) : (
      <div className="divide-y divide-border">
        {endpoints.slice(0, 5).map((endpoint, i) => (
          <div
            key={`${endpoint.serviceName}-${endpoint.method}-${endpoint.route}-${i}`}
            className="py-2.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className={`text-2xs font-mono px-1.5 py-0.5 rounded font-bold shrink-0 ${getMethodBadgeClass(endpoint.method)}`}>
                {endpoint.method || 'HTTP'}
              </span>
              <span className="font-mono text-xs text-foreground truncate" title={endpoint.route}>
                {endpoint.route}
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0 text-xs tabular-nums">
              <div className="text-right">
                <div className="font-semibold text-foreground">
                  {endpoint.requestCount} {endpoint.requestCount === 1 ? 'chamada' : 'chamadas'}
                </div>
                <div className="text-2xs text-muted-foreground" title="95% das chamadas foram mais rápidas que isto">
                  p95 <strong className={latencyTextClass(endpoint.p95DurationMs)}>{formatDuration(endpoint.p95DurationMs)}</strong>
                  {endpoint.errorRate > 0 && <strong className="text-danger ml-1.5">{endpoint.errorRate}% com erro</strong>}
                </div>
              </div>
              <IconButton
                size="sm"
                label={`Ver traces de ${endpoint.route}`}
                icon={<ArrowRight className="w-3.5 h-3.5" />}
                onClick={() => onFilterByEndpoint(endpoint.route)}
              />
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);
