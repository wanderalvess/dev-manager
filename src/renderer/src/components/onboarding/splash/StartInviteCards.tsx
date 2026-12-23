import React from 'react';
import { ArrowRight, CircleDot, CloudSun, Timer, X } from 'lucide-react';
import { DEFAULT_START_CITY } from '../../../../../shared/weather';
import { requestSettingsTab } from '../../../utils/settingsDeepLink';
import type { StartScreenData } from './useStartScreenData';
import { automationSuggestions } from './startEmptyUtils';
import { START_ROW, START_SURFACE } from './startCardStyles';
import { StartCardHeader } from './StartCardHeader';

const JIRA_GAINS = ['A issue em que você parou', 'Sprint e prazos de hoje', 'Horas lançadas na semana'];

/** Convite para ligar o Jira na tela de início. Dá para dispensar: depois disso a tela não toca mais no assunto. */
export const StartJiraInvite: React.FC<{ onOpenTab: (tab: string) => void; onDismiss: () => void; className?: string }> = ({
  onOpenTab,
  onDismiss,
  className = ''
}) => (
  <article aria-label="Ligar o Jira" className={`${START_SURFACE} flex-wrap items-center content-center !gap-x-8 !gap-y-2 !pr-14 ${className}`}>
    <div className="flex flex-col gap-1.5">
      <StartCardHeader icon={CircleDot} title="Jira · opcional" />
      <p className="m-0 text-lg font-bold tracking-tight">Veja seu dia aqui.</p>
    </div>
    <ul className="m-0 p-0 list-none flex flex-col gap-1 text-xs text-muted-foreground [@media(max-height:800px)]:hidden">
      {JIRA_GAINS.map((gain) => (
        <li key={gain} className="flex items-center gap-2">
          <span aria-hidden="true" className="w-1 h-1 rounded-full bg-primary shrink-0" />
          {gain}
        </li>
      ))}
    </ul>
    <button
      type="button"
      onClick={() => {
        requestSettingsTab('tokens');
        onOpenTab('settings');
      }}
      className="ml-auto h-10 px-4 rounded-xl border border-border text-xs font-bold text-primary inline-flex items-center gap-2 cursor-pointer transition-colors hover:bg-primary/10"
    >
      Conectar o Jira <ArrowRight className="w-3.5 h-3.5" />
    </button>
    <button
      type="button"
      onClick={onDismiss}
      aria-label="Não mostrar mais o convite do Jira"
      title="Não mostrar mais"
      className="absolute right-4 top-1/2 -mt-3.5 w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
    >
      <X className="w-3.5 h-3.5" />
    </button>
  </article>
);

/**
 * Semana ainda sem uso contado: em vez de um gráfico zerado, o que automatizar primeiro. O tempo ao lado é o padrão do
 * Hub para fazer a mesma coisa à mão, e por isso vai marcado como estimativa.
 */
export const StartWeekSuggestions: React.FC<{ disabledModules: readonly string[]; onOpenTab: (tab: string) => void }> = ({
  disabledModules,
  onOpenTab
}) => {
  const items = automationSuggestions(disabledModules);
  return (
    <div className="flex-1 flex flex-col gap-2 min-w-0">
      <p className="m-0 text-sm font-semibold">Nenhuma automação nesta semana ainda.</p>
      {items.length > 0 && (
        <>
          <p className="m-0 text-xs text-muted-foreground">Por onde começar, com o tempo que cada tarefa costuma levar à mão (estimativa):</p>
          <ul className="m-0 p-0 list-none flex flex-col gap-1 min-w-0">
            {items.map((item) => (
              <li key={item.key}>
                <button type="button" onClick={() => onOpenTab(item.tab)} className={`${START_ROW} group w-full text-left cursor-pointer`}>
                  <Timer className="w-3.5 h-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="flex-1 min-w-0 truncate text-xs font-semibold">{item.title}</span>
                  <span className="shrink-0 text-2xs text-muted-foreground tabular-nums">~{item.minutes} min</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

/** Clima desligado: um link discreto no rodapé para religar, em vez de um cartão inteiro pedindo a cidade. */
export const StartWeatherOffLink: React.FC<{ data: StartScreenData }> = ({ data }) => {
  if (data.city) return null;
  return (
    <button
      type="button"
      onClick={() => void data.saveCity(DEFAULT_START_CITY)}
      title={`Liga o clima em ${DEFAULT_START_CITY}; depois dá para trocar a cidade no cartão`}
      className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
    >
      <CloudSun className="w-3.5 h-3.5" aria-hidden="true" /> Clima desligado · ligar
    </button>
  );
};
