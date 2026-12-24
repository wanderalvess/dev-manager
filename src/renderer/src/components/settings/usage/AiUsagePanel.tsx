import React, { useState } from 'react';
import { AI_USAGE_PERIODS, type AiUsageGroup, type AiUsagePeriod } from '../../../../../shared/types';
import { useAiUsage } from '../../../hooks/settings/useAiUsage';
import { AI_USAGE_LOCAL_NOTE, formatCost, formatTokens } from '../../../utils/aiUsageViewUtils';
import { settingsPath } from '../../../utils/settingsPath';
import { SETTINGS_GRID_3, SettingsDisclosure } from '../SettingsCard';
import { SettingsSegmented, SettingsStat } from '../SettingsControls';

const GroupTable: React.FC<{ title: string; groups: AiUsageGroup[] }> = ({ title, groups }) => (
  <section aria-label={title} className="min-w-0">
    <h4 className="mb-1 text-[13px] font-semibold text-foreground">{title}</h4>
    {groups.length === 0 ? (
      <p className="text-xs text-muted-foreground">Sem registro</p>
    ) : (
      <ul className="divide-y divide-border">
        {groups.map((g) => (
          <li key={g.key} className="flex items-baseline justify-between gap-3 py-2 text-[13px]">
            <span className="min-w-0 break-words text-foreground">{g.label}</span>
            <span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">
              <span className="text-foreground">{formatTokens(g.totalTokens)}</span> em {g.calls} {g.calls === 1 ? 'chamada' : 'chamadas'}
              {g.costEstimate !== undefined && `, ~${formatCost(g.costEstimate)}`}
            </span>
          </li>
        ))}
      </ul>
    )}
  </section>
);

/** Tokens de IA por período, provedor/modelo e origem, em "Meu uso". */
export const AiUsagePanel: React.FC = () => {
  const [period, setPeriod] = useState<AiUsagePeriod>('30d');
  const { report, error } = useAiUsage(period);

  return (
    <SettingsDisclosure
      id="field-aiUsage"
      title="Uso de IA (tokens)"
      description={`Quanto cada motor consumiu. O teto é definido em ${settingsPath('ai')}.`}
      summary={report ? `${formatTokens(report.totals.totalTokens)} tokens` : undefined}
    >
      <SettingsSegmented label="Período do uso de IA" options={AI_USAGE_PERIODS} value={period} onChange={setPeriod} />

      {error && <p className="text-xs text-danger">{error}</p>}
      {report && !report.enabled && (
        <p className="text-xs text-warning">A contagem de uso está desligada: tokens não são registrados e o teto não é aplicado.</p>
      )}
      {report && report.enabled && report.totals.calls === 0 && (
        <p className="text-xs text-muted-foreground">Nenhuma chamada de IA registrada neste período.</p>
      )}

      {report && report.totals.calls > 0 && (
        <>
          <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-5">
            <SettingsStat label="Chamadas" value={String(report.totals.calls)} />
            <SettingsStat label="Entrada" value={formatTokens(report.totals.promptTokens)} />
            <SettingsStat label="Saída" value={formatTokens(report.totals.completionTokens)} />
            <SettingsStat label="Total" value={formatTokens(report.totals.totalTokens)} />
          </div>
          {report.costEstimate !== undefined && (
            <p className="text-xs text-muted-foreground">
              Custo estimado: <span className="text-foreground">~{formatCost(report.costEstimate)}</span>, pelos preços por milhão de tokens
              que você informou em cada motor.
            </p>
          )}
          <div className={SETTINGS_GRID_3}>
            <GroupTable title="Por provedor" groups={report.byProvider} />
            <GroupTable title="Por modelo" groups={report.byModel} />
            <GroupTable title="Por origem" groups={report.bySource} />
          </div>
        </>
      )}

      <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">{AI_USAGE_LOCAL_NOTE}</p>
    </SettingsDisclosure>
  );
};
