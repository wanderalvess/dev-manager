import React from 'react';
import { ArrowRight, CloudSun, Timer, X } from 'lucide-react';
import { DEFAULT_START_CITY } from '../../../../../shared/weather';
import { requestSettingsTab } from '../../../utils/settingsDeepLink';
import type { StartScreenData } from './useStartScreenData';
import { automationSuggestions } from './startEmptyUtils';
import { START_CARD, START_EYEBROW, START_LINK, START_ROW } from './startCardStyles';

const JIRA_GAINS = ['A issue em que você parou', 'Sprint e prazos de hoje', 'Horas lançadas na semana'];

/** Convite para ligar o Jira na tela de início. Dá para dispensar: depois disso a tela não toca mais no assunto. */
export const StartJiraInvite: React.FC<{ onOpenTab: (tab: string) => void; onDismiss: () => void; className?: string }> = ({
  onOpenTab,
  onDismiss,
  className = ''
}) => (
  <article aria-label="Ligar o Jira" className={`${START_CARD} border-dashed ${className}`}>
    <div className="flex items-center justify-between gap-2">
      <span className={START_EYEBROW}>Jira · opcional</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Não mostrar mais o convite do Jira"
        title="Não mostrar mais"
        className="w-7 h-7 -mr-1.5 -mt-1 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
    <p className="m-0 text-sm font-semibold">Veja seu dia aqui.</p>
    <ul className="m-0 p-0 list-none flex flex-col gap-1 text-xs text-muted-foreground">
      {JIRA_GAINS.map((gain) => (
        <li key={gain} className="flex items-center gap-1.5">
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
      className={`${START_LINK} mt-auto`}
    >
      Conectar o Jira <ArrowRight className="w-3.5 h-3.5" />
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
                  <span className="shrink-0 font-mono text-2xs text-muted-foreground">~{item.minutes} min</span>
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
