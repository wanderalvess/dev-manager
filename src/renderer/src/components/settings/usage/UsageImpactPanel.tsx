import React from 'react';
import type { UsageImpact, UsageImpactWindow } from '../../../../../shared/types';
import { usageModuleLabel } from '../../../../../shared/usageActions';
import { barPercent } from '../../../utils/usageViewUtils';
import { confirmedShare, formatSavedTime } from '../../../utils/usageImpactViewUtils';
import { SETTINGS_BUTTON_CLASS, SettingsDisclosure } from '../SettingsCard';
import { SettingsStat } from '../SettingsControls';
import { UsageBar } from './UsageBar';
import { UsageBaselineTable } from './UsageBaselineTable';

interface UsageImpactPanelProps {
  impact: UsageImpact | null;
  loading: boolean;
  error: string | null;
  onChangeBaseline: (key: string, minutes: number) => void;
  onResetBaseline: (key: string) => void;
  onExport: () => void;
}

const WindowStat: React.FC<{ title: string; window: UsageImpactWindow }> = ({ title, window }) => (
  <SettingsStat
    label={title}
    value={formatSavedTime(window.savedMs)}
    hint={
      confirmedShare(window) === null
        ? 'Nenhum uso com tempo manual de referência'
        : `${formatSavedTime(window.confirmedMs)} confirmado · ${formatSavedTime(window.savedMs - window.confirmedMs)} estimado`
    }
  />
);

/** Tempo economizado na semana, no mês e desde o início, por módulo, e as linhas de base editáveis. */
export const UsageImpactPanel: React.FC<UsageImpactPanelProps> = ({
  impact,
  loading,
  error,
  onChangeBaseline,
  onResetBaseline,
  onExport
}) => {
  const maxModule = Math.max(0, ...(impact?.total.byModule.map((m) => m.savedMs) ?? []));
  const share = impact ? confirmedShare(impact.total) : null;

  return (
    <SettingsDisclosure
      id="field-usageImpact"
      title="Meu impacto (tempo economizado)"
      description="Quanto as automações pouparam, e quanto tempo cada uma levava à mão."
      summary={impact ? formatSavedTime(impact.total.savedMs) : undefined}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="min-w-0 flex-1 basis-64 max-w-prose text-xs leading-relaxed text-muted-foreground">
          Usos com sucesso × o tempo que você levava à mão − o tempo real no Hub. Falhas não contam e o resultado nunca é negativo.
        </p>
        <button type="button" onClick={onExport} disabled={!impact} className={SETTINGS_BUTTON_CLASS} title="Baixa a tabela abaixo em CSV (Excel Brasil)">
          Exportar CSV
        </button>
      </div>

      {error && <p className="text-xs text-danger">{error}</p>}
      {loading && !impact && <p className="text-xs text-muted-foreground">Carregando…</p>}

      {impact && (
        <>
          <div className="grid grid-cols-1 @2xl:grid-cols-3 gap-5">
            <WindowStat title="Últimos 7 dias" window={impact.week} />
            <WindowStat title="Últimos 30 dias" window={impact.month} />
            <WindowStat title="Desde o início" window={impact.total} />
          </div>

          {share !== null && share < 100 && (
            <p className="max-w-prose border-l-2 border-warning pl-3 text-xs leading-relaxed text-muted-foreground">
              {share === 0 ? 'Todo o tempo economizado' : `${100 - share}% do tempo economizado`} usa tempos{' '}
              <strong className="text-foreground">padrão (estimativas)</strong>, não medições suas. Informe na tabela quanto tempo você
              levava à mão para confirmar os números.
            </p>
          )}

          {impact.total.byModule.length > 0 && (
            <section aria-label="Economia por módulo" className="space-y-2">
              <h4 className="text-[13px] font-semibold text-foreground">Por módulo, desde o início</h4>
              <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-x-8 gap-y-2.5">
                {impact.total.byModule.map((m) => (
                  <UsageBar key={m.module} label={usageModuleLabel(m.module)} value={formatSavedTime(m.savedMs)} percent={barPercent(m.savedMs, maxModule)} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Fora do bloco de cima para a busca achar o campo antes de os números chegarem */}
      <section id="field-usageBaselines" aria-label="Tempo que você levava à mão" className="space-y-2">
        <h4 className="text-[13px] font-semibold text-foreground">Quanto tempo você levava à mão</h4>
        {impact && <UsageBaselineTable rows={impact.rows} onChange={onChangeBaseline} onReset={onResetBaseline} />}
      </section>
    </SettingsDisclosure>
  );
};
