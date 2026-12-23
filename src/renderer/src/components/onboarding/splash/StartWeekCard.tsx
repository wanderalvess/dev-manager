import React from 'react';
import { CalendarDays } from 'lucide-react';
import type { StartScreenData } from './useStartScreenData';
import { formatSaved } from './startScreenUtils';
import { formatHours, weekBars } from './startHomeUtils';
import { START_CARD, START_SURFACE, START_TILE } from './startCardStyles';
import { StartCardHeader } from './StartCardHeader';
import { StartWeekSuggestions } from './StartInviteCards';

/** Horas curtas para caber em cima da barra: "3h45", "4h". */
const compactHours = (seconds: number): string => {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m}min`;
};

const KPI_TILE = `${START_TILE} px-4 py-3 [@media(max-height:800px)]:py-2`;
const KPI_VALUE = 'text-3xl [@media(max-height:800px)]:text-2xl font-extrabold tracking-tighter leading-none tabular-nums';

/**
 * A semana: as automações (e, com o Jira, as horas) e as barras de segunda a domingo. Com `wide`, a célula ocupa a largura
 * do painel e se deita: os números de um lado, as barras do outro.
 */
export const StartWeekCard: React.FC<{
  data: StartScreenData;
  onOpenTab?: (tab: string) => void;
  wide?: boolean;
  className?: string;
}> = ({ data, onOpenTab, wide = false, className = '' }) => {
  const jiraOn = !!data.jira?.success;
  const { bars, unit } = weekBars(new Date(), data.jira, data.week?.days ?? null);
  const runs = data.week?.summary.totalRuns ?? 0;
  const barValue = (v: number) => (v <= 0 ? '' : unit === 'hours' ? compactHours(v) : `${v}`);
  // Semana sem nenhuma automação e sem Jira: o gráfico zerado parecia quebrado; no lugar, por onde começar
  if (onOpenTab && !jiraOn && !data.usageOff && data.week && runs === 0) {
    return (
      <article aria-label="Sua semana" className={`${START_CARD} ${className}`}>
        <StartCardHeader icon={CalendarDays} title="Sua semana" />
        <StartWeekSuggestions disabledModules={data.disabledModules} onOpenTab={onOpenTab} />
      </article>
    );
  }
  const unitLabel = <span className="shrink-0 text-2xs text-muted-foreground">{unit === 'hours' ? 'horas no Jira por dia' : 'automações por dia'}</span>;
  const saved = !!data.week && data.week.savedMs > 0 && (
    <span
      title="Tempo economizado: uma estimativa, que usa o tempo que você levava à mão ou o padrão do Hub"
      className="px-2 py-1 rounded-full bg-success/12 text-success text-2xs font-bold leading-none tabular-nums whitespace-nowrap"
    >
      {formatSaved(data.week.savedMs)} economizados
    </span>
  );
  const runsBlock = data.usageOff ? (
    <p className="m-0 text-xs text-muted-foreground">A contagem de uso está desligada (Configurações › Uso & privacidade).</p>
  ) : (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${jiraOn ? KPI_TILE : ''}`}>
      <span className={KPI_VALUE}>{data.week ? runs : '–'}</span>
      <span className="text-xs text-muted-foreground">{runs === 1 ? 'automação' : 'automações'} em 7 dias</span>
      {saved}
    </div>
  );
  const chart = (
        <div
          className="flex-1 min-h-24 grid grid-cols-7 gap-2 min-w-0"
          role="img"
          aria-label={unit === 'hours' ? 'Horas lançadas no Jira por dia da semana' : 'Automações por dia da semana'}
        >
          {bars.map((b) => (
            <div
              key={b.day}
              className="h-full flex flex-col items-center gap-1 min-w-0"
              title={unit === 'hours' ? formatHours(b.value) : `${b.value}`}
            >
              <span
                className={`h-3 text-2xs leading-3 tabular-nums truncate max-w-full ${b.today ? 'text-primary font-bold' : 'text-muted-foreground'}`}
              >
                {barValue(b.value)}
              </span>
              <span className="flex-1 min-h-0 w-full flex items-end rounded-lg bg-muted overflow-hidden">
                {b.value > 0 && (
                  <span
                    className={`w-full rounded-lg transition-[height] duration-700 ${b.today ? 'bg-primary' : 'bg-[var(--start-bar-past)]'}`}
                    style={{ height: `${Math.max(b.percent, 6)}%` }}
                  />
                )}
              </span>
              <span className={`text-2xs ${b.today ? 'text-foreground font-bold' : 'text-muted-foreground'}`}>{b.label}</span>
            </div>
          ))}
        </div>
  );
  if (wide) {
    return (
      <article aria-label="Sua semana" className={`${START_SURFACE} flex-col sm:flex-row ${className}`}>
        <div className="shrink-0 sm:w-64 flex flex-col gap-3 [@media(max-height:800px)]:gap-2">
          <StartCardHeader icon={CalendarDays} title="Sua semana" />
          {runsBlock}
          {jiraOn && (
            <div className={KPI_TILE}>
              <span className={`${KPI_VALUE} block`}>{formatHours(data.jira!.weekSeconds)}</span>
              <p className="m-0 mt-1 text-xs text-muted-foreground">lançadas no Jira desde segunda</p>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0 min-h-24 flex flex-col gap-2">
          <span className="self-end">{unitLabel}</span>
          {chart}
        </div>
      </article>
    );
  }
  return (
    <article aria-label="Sua semana" className={`${START_CARD} ${className}`}>
      <StartCardHeader icon={CalendarDays} title="Sua semana">
        {unitLabel}
      </StartCardHeader>
      {runsBlock}
      {jiraOn && <p className="m-0 text-xs text-muted-foreground">{formatHours(data.jira!.weekSeconds)} lançadas no Jira desde segunda</p>}
      {chart}
    </article>
  );
};
