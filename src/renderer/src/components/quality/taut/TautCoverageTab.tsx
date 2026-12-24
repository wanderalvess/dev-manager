import React from 'react';
import { Search, RefreshCw, ShieldCheck } from 'lucide-react';
import type { TautCoverageReport } from '../../../../../shared/types';
import type { TautCoverageStatusFilter } from '../../../utils/tautPanelUtils';
import { EmptyState, LoadState, UI_BUTTON_CLASS } from '../../ui/LoadState';

interface TautCoverageTabProps {
  coverageReport: TautCoverageReport | null;
  loadingCoverage: boolean;
  coverageError: string | null;
  onRecalculate: () => void;
  filteredCoverageItems: TautCoverageReport['items'];
  coverageSearch: string;
  onSearchChange: (value: string) => void;
  coverageStatusFilter: TautCoverageStatusFilter;
  onStatusFilterChange: (value: TautCoverageStatusFilter) => void;
}

export const TautCoverageTab: React.FC<TautCoverageTabProps> = ({
  coverageReport,
  loadingCoverage,
  coverageError,
  onRecalculate,
  filteredCoverageItems,
  coverageSearch,
  onSearchChange,
  coverageStatusFilter,
  onStatusFilterChange
}) => (
  <div className="rounded-xl bg-card border border-border p-4">
    <LoadState
      loading={loadingCoverage}
      loadingLabel="Lendo os CSVs e os arquivos de teste…"
      error={coverageError}
      errorTitle="Não foi possível calcular a cobertura"
      onRetry={onRecalculate}
      isEmpty={!coverageReport?.items.length}
      empty={
        <EmptyState
          icon={ShieldCheck}
          title="Nenhum caso do Zephyr encontrado"
          description="Coloque na pasta Insumo do projeto os CSVs exportados do Zephyr e leia de novo."
          action={
            <button type="button" onClick={onRecalculate} className={UI_BUTTON_CLASS}>
              Ler de novo
            </button>
          }
        />
      }
    >
      {coverageReport && (
        <div className="space-y-3">
          <div className="space-y-2">
            <p className="text-sm text-foreground">
              <b className="tabular-nums">{coverageReport.coveragePercentage}%</b> dos casos do Zephyr automatizados
              <span className="text-muted-foreground">
                {' '}
                ({coverageReport.automatedCount} de {coverageReport.totalScenarios})
              </span>
            </p>
            <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, coverageReport.coveragePercentage)}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[16rem] max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                type="text"
                value={coverageSearch}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Buscar caso"
                placeholder="Buscar por chave (PROJ-T123) ou arquivo"
                className="w-full pl-9 pr-3 h-9 rounded-lg bg-background border border-input text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
              />
            </div>
            {(
              [
                ['all', 'Todos', coverageReport.items.length],
                ['automated', 'Automatizados', coverageReport.automatedCount],
                ['pending', 'Pendentes', coverageReport.pendingCount]
              ] as const
            ).map(([value, label, count]) => (
              <button
                key={value}
                type="button"
                aria-pressed={coverageStatusFilter === value}
                onClick={() => onStatusFilterChange(value)}
                className={`px-2.5 h-7 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  coverageStatusFilter === value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
                }`}
              >
                {label} ({count})
              </button>
            ))}
            <button type="button" onClick={onRecalculate} disabled={loadingCoverage} className={`${UI_BUTTON_CLASS} ml-auto`} title="Lê de novo os CSVs e os arquivos de teste">
              <RefreshCw className={`w-3.5 h-3.5 ${loadingCoverage ? 'animate-spin' : ''}`} />
              Recalcular
            </button>
          </div>

          <div className="max-h-[max(24rem,calc(100vh-26rem))] overflow-y-auto border border-border rounded-lg">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-muted text-muted-foreground sticky top-0">
                <tr>
                  <th className="py-2 px-3 font-semibold w-40">Caso</th>
                  <th className="py-2 px-3 font-semibold w-32">Situação</th>
                  <th className="py-2 px-3 font-semibold">Arquivo de teste</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredCoverageItems.map((item) => (
                  <tr key={item.key}>
                    <td className="py-2 px-3 font-mono font-semibold text-foreground">{item.key}</td>
                    <td className={`py-2 px-3 font-medium ${item.status === 'automated' ? 'text-success' : 'text-warning'}`}>
                      {item.status === 'automated' ? 'Automatizado' : 'Pendente'}
                    </td>
                    <td className="py-2 px-3 font-mono text-2xs text-muted-foreground break-all">{item.filePath}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredCoverageItems.length === 0 && <EmptyState title="Nenhum caso com estes filtros" />}
          </div>
        </div>
      )}
    </LoadState>
  </div>
);
