import React from 'react';
import { CircleDot, ExternalLink, History, RotateCw } from 'lucide-react';
import type { JiraTodayIssue, JiraTodayReport } from '../../../../../shared/jiraToday';
import { formatHours, relativeDay, sprintDaysLeft, sprintLeftLabel } from './startHomeUtils';
import { START_CARD, START_LINK, START_ROW, openExternal } from './startCardStyles';
import { StartCardHeader } from './StartCardHeader';

const STATUS_PILL = 'shrink-0 px-2 py-1 rounded-full text-2xs font-semibold leading-none';

/** Onde a pessoa parou: a issue do último lançamento de horas (ou a primeira em andamento). */
export const StartContinueCard: React.FC<{
  jira: JiraTodayReport;
  className?: string;
}> = ({ jira, className = '' }) => {
  const last = jira.lastWorked;
  if (!last) {
    return (
      <article aria-label="Continuar de onde parou" className={`${START_CARD} ${className}`}>
        <StartCardHeader icon={History} title="Continuar de onde parou" />
        <p className="m-0 text-xs sm:text-sm text-muted-foreground">Nenhuma issue em andamento nem horas lançadas nesta semana.</p>
      </article>
    );
  }
  const { issue } = last;
  // O número da issue em marca d'água, quase apagado para não disputar com o título
  const issueNumber = issue.key.split('-').pop() ?? '';
  const others = jira.inProgress.filter((i) => i.key !== issue.key).slice(0, 3);
  return (
    <article
      aria-label="Continuar de onde parou"
      className={`${START_CARD} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-4 bottom-10 text-[8rem] font-black leading-none tracking-tighter text-foreground opacity-[0.035]"
      >
        {issueNumber}
      </span>
      <StartCardHeader icon={History} title="Continuar de onde parou">
        {issue.status && <span className={`${STATUS_PILL} bg-primary/10 text-primary [@media(max-width:1440px)]:hidden`}>{issue.status}</span>}
      </StartCardHeader>
      <div className="relative flex flex-col gap-1 min-w-0">
        <span className="font-mono text-xs font-semibold text-primary">{issue.key}</span>
        <p className="m-0 text-lg 2xl:text-xl [@media(min-height:900px)]:2xl:text-2xl font-bold tracking-tight leading-snug line-clamp-3 [@media(max-height:800px)]:line-clamp-2">
          {issue.summary}
        </p>
      </div>
      {others.length > 0 && (
        <div className="relative flex flex-col gap-1.5 min-w-0">
          <span className="text-2xs font-medium text-muted-foreground">Também em andamento</span>
          <ul className="m-0 p-0 list-none flex flex-wrap [@media(max-height:800px)]:flex-nowrap gap-1.5 [@media(max-height:800px)]:[&>li:nth-child(n+3)]:hidden">
            {others.map((o) => (
              <li key={o.key} className="min-w-0">
                <button
                  type="button"
                  onClick={() => openExternal(o.url)}
                  title={o.summary}
                  className="h-7 w-full max-w-60 px-2.5 rounded-lg bg-muted/60 border border-border/70 hover:border-primary/50 hover:bg-primary/5 transition-colors flex items-center gap-1.5 text-xs cursor-pointer"
                >
                  <span className="font-mono font-bold text-primary shrink-0">{o.key.split('-').pop()}</span>
                  <span className="truncate text-muted-foreground">{o.summary}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="relative mt-auto border-t border-border/60 pt-3 [@media(max-height:800px)]:pt-2.5 flex items-center justify-between gap-3">
        {last.day && last.seconds > 0 ? (
          <p className="m-0 min-w-0 text-xs text-muted-foreground">
            {relativeDay(last.day, new Date())} você lançou{' '}
            <strong className="text-sm font-bold text-foreground tabular-nums whitespace-nowrap">{formatHours(last.seconds)}</strong>
          </p>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => openExternal(issue.url)}
          className="start-primary-button shrink-0 h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Abrir no Jira
        </button>
      </div>
    </article>
  );
};

const IssueRow: React.FC<{
  issue: JiraTodayIssue;
  tag: string;
  tone: 'info' | 'warning';
}> = ({ issue, tag, tone }) => (
  <li>
    <button type="button" onClick={() => openExternal(issue.url)} className={`${START_ROW} w-full text-left cursor-pointer`}>
      <span className="font-mono text-2xs font-semibold text-primary shrink-0">{issue.key}</span>
      <span className="flex-1 min-w-0 truncate text-xs font-medium">{issue.summary}</span>
      <span className={`${STATUS_PILL} ${tone === 'warning' ? 'bg-warning/15 text-warning' : 'bg-info/15 text-info'}`}>{tag}</span>
    </button>
  </li>
);

/** Sprint, issues em andamento e prazos de hoje. */
export const StartJiraCard: React.FC<{
  jira: JiraTodayReport;
  className?: string;
}> = ({ jira, className = '' }) => {
  const sprint = jira.sprint;
  const left = sprintLeftLabel(sprintDaysLeft(sprint?.endDate, new Date()));
  const dueKeys = new Set(jira.dueSoon.map((i) => i.key));
  const allRows = [
    ...jira.dueSoon.map((issue) => ({
      issue,
      tag: 'prazo hoje',
      tone: 'warning' as const
    })),
    ...jira.inProgress.filter((i) => !dueKeys.has(i.key)).map((issue) => ({ issue, tag: 'andamento', tone: 'info' as const }))
  ];
  const maxRows = sprint ? 4 : 5;
  const rows = allRows.slice(0, maxRows);
  const remaining = allRows.length - maxRows;
  const percent = sprint && sprint.total > 0 ? Math.round((sprint.done / sprint.total) * 100) : 0;

  return (
    <article aria-label="Jira hoje" className={`${START_CARD} ${className}`}>
      <StartCardHeader icon={CircleDot} title="Jira · hoje" />
      {sprint && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="m-0 text-sm font-semibold truncate">{sprint.name}</p>
              <p className="m-0 text-2xs text-muted-foreground tabular-nums">
                {sprint.done} de {sprint.total} concluídas
                {left ? ` · ${left}` : ''}
              </p>
            </div>
            <span className="shrink-0 text-2xl font-bold tracking-tight leading-none tabular-nums">
              {percent}
              <span className="text-sm text-muted-foreground">%</span>
            </span>
          </div>
          <div
            className="h-2 rounded-full bg-muted overflow-hidden"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso da sprint"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-700"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="m-0 text-xs sm:text-sm text-muted-foreground">Nada em andamento nem com prazo para hoje.</p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-1.5 min-w-0 [@media(max-height:900px)]:[&>li:nth-child(n+4)]:hidden [@media(max-height:800px)]:[&>li:nth-child(n+3)]:hidden">
          {rows.map((r) => (
            <IssueRow key={r.issue.key} {...r} />
          ))}
        </ul>
      )}
      <p className="m-0 mt-auto border-t border-border/60 pt-3 [@media(max-height:800px)]:pt-2 text-2xs text-muted-foreground tabular-nums">
        <strong className="text-foreground">{jira.inProgress.length}</strong> em andamento ·{' '}
        <strong className={jira.dueSoon.length > 0 ? 'text-warning' : 'text-foreground'}>{jira.dueSoon.length}</strong> com prazo hoje
        {remaining > 0 ? ` · +${remaining} fora da lista` : ''}
      </p>
    </article>
  );
};

/** Jira ainda carregando, ou cadastrado mas respondendo com erro (sem fonte Jira a tela mostra outros cartões). */
export const StartJiraNotice: React.FC<{
  jira: JiraTodayReport | null;
  onRetry: () => void;
  className?: string;
}> = ({ jira, onRetry, className = '' }) => (
  <article aria-label="Jira" className={`${START_CARD} ${className}`}>
    <StartCardHeader icon={CircleDot} title="Jira" />
    {jira === null ? (
      <p className="m-0 flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
        <RotateCw className="w-4 h-4 animate-spin" /> Lendo suas issues...
      </p>
    ) : (
      <>
        <p className="m-0 text-xs sm:text-sm text-muted-foreground">{jira.error}</p>
        <button type="button" onClick={onRetry} className={START_LINK}>
          <RotateCw className="w-3.5 h-3.5" /> Tentar de novo
        </button>
      </>
    )}
  </article>
);
