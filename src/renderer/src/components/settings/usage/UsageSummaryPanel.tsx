import React from 'react';
import type { UsageSummary } from '../../../../../shared/types';
import { usageModuleLabel } from '../../../../../shared/usageActions';
import {
  USAGE_RANGES,
  barPercent,
  formatDuration,
  formatWeekLabel,
  hasUsage,
  lastWeeks,
  successRate,
  type UsageRange
} from '../../../utils/usageViewUtils';
import { SETTINGS_GRID_2, SettingsDisclosure } from '../SettingsCard';
import { SettingsSegmented, SettingsStat } from '../SettingsControls';
import { UsageBar } from './UsageBar';

interface UsageSummaryPanelProps {
  summary: UsageSummary | null;
  loading: boolean;
  error: string | null;
  range: UsageRange;
  onRangeChange: (range: UsageRange) => void;
}

const ORIGIN_LABEL = { ui: 'Interface', rest: 'API REST', mcp: 'IA (MCP)' } as const;
const WEEKS_SHOWN = 8;
const TH = 'py-2 pr-4 font-medium';
const TD = 'py-2 pr-4';

/** Totais, uso por módulo, semanas e as ações mais usadas, a partir do resumo local. */
export const UsageSummaryPanel: React.FC<UsageSummaryPanelProps> = ({ summary, loading, error, range, onRangeChange }) => {
  const rate = summary ? successRate(summary.totalOk, summary.totalRuns) : null;
  const totalMs = summary?.byModule.reduce((sum, m) => sum + m.totalMs, 0) ?? 0;
  const weeks = summary ? lastWeeks(summary.byWeek, WEEKS_SHOWN) : [];
  const maxWeek = Math.max(0, ...weeks.map((w) => w.runs));
  const maxModule = Math.max(0, ...(summary?.byModule.map((m) => m.runs) ?? []));
  const topRows = summary?.rows.slice(0, 8) ?? [];

  return (
    <SettingsDisclosure
      id="field-usageSummary"
      title="Meu uso"
      description="O que você executou neste PC, pela interface, pela API REST e pela IA (MCP)."
      summary={summary ? (summary.totalRuns === 1 ? '1 execução' : `${summary.totalRuns} execuções`) : undefined}
    >
      <SettingsSegmented label="Período" options={USAGE_RANGES} value={range} onChange={onRangeChange} />

      {error && <p className="text-xs text-danger">{error}</p>}
      {loading && !summary && <p className="text-xs text-muted-foreground">Carregando…</p>}

      {summary && !hasUsage(summary) && !error && (
        <p className="text-xs text-muted-foreground">
          {summary.enabled
            ? 'Nenhum uso registrado neste período. Execute uma automação (deploy, backup, testes…) e volte aqui.'
            : 'A contagem está desligada, então nada é registrado.'}
        </p>
      )}

      {summary && hasUsage(summary) && (
        <>
          <div className="grid grid-cols-1 @md:grid-cols-3 gap-5">
            <SettingsStat label="Execuções" value={String(summary.totalRuns)} />
            <SettingsStat
              label="Sucesso"
              value={rate === null ? '—' : `${rate}%`}
              hint={summary.totalFailed > 0 ? `${summary.totalFailed} com falha` : 'nenhuma falha'}
            />
            <SettingsStat label="Tempo executando" value={formatDuration(totalMs)} />
          </div>

          <div className={SETTINGS_GRID_2}>
            <section aria-label="Uso por módulo" className="space-y-2.5">
              <h4 className="text-[13px] font-semibold text-foreground">Por módulo</h4>
              {summary.byModule.map((m) => (
                <UsageBar key={m.module} label={usageModuleLabel(m.module)} value={m.runs} percent={barPercent(m.runs, maxModule)} />
              ))}
            </section>

            <section aria-label="Uso por semana" className="space-y-2.5">
              <h4 className="text-[13px] font-semibold text-foreground">Últimas {WEEKS_SHOWN} semanas</h4>
              <div className="flex h-32 items-end gap-1.5">
                {weeks.map((w) => (
                  <div key={w.weekStart} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-xs tabular-nums text-muted-foreground">{w.runs || ''}</span>
                    <div
                      className="w-full rounded-t bg-primary"
                      style={{ height: `${barPercent(w.runs, maxWeek)}%` }}
                      title={`Semana de ${formatWeekLabel(w.weekStart)}: ${w.runs} execuções`}
                    />
                    <span className="text-xs tabular-nums text-muted-foreground">{formatWeekLabel(w.weekStart)}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section aria-label="Ações mais usadas" className="space-y-1">
            <h4 className="text-[13px] font-semibold text-foreground">Ações mais usadas</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className={TH}>Ação</th>
                    <th className={TH}>Origem</th>
                    <th className={`${TH} text-right`}>Execuções</th>
                    <th className={`${TH} text-right`}>Falhas</th>
                    <th className="py-2 text-right font-medium">Média</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {topRows.map((r) => (
                    <tr key={`${r.module}/${r.action}/${r.origin}`}>
                      <td className={TD}>
                        <span className="text-foreground">{usageModuleLabel(r.module)}</span>{' '}
                        <span className="font-mono text-xs text-muted-foreground">{r.action}</span>
                      </td>
                      <td className={`${TD} text-muted-foreground`}>{ORIGIN_LABEL[r.origin]}</td>
                      <td className={`${TD} text-right tabular-nums`}>{r.runs}</td>
                      <td className={`${TD} text-right tabular-nums ${r.failed > 0 ? 'text-danger' : 'text-muted-foreground'}`}>{r.failed}</td>
                      <td className="py-2 text-right tabular-nums text-muted-foreground">{formatDuration(r.avgMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </SettingsDisclosure>
  );
};
