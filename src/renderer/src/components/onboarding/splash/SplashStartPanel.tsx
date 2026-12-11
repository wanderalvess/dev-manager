import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ChangelogHighlight } from '../../../utils/changelogUtils';
import type { StartScreenData } from './useStartScreenData';
import { SplashWeatherCard } from './SplashWeatherCard';
import { StartContinueCard, StartJiraCard, StartJiraNotice } from './StartJiraCards';
import { StartEnvCard, StartPcCard, StartWeekCard } from './StartStatusCards';
import { StartShortcutsCard } from './StartShortcutsCard';
import { StartJiraInvite } from './StartInviteCards';
import { JIRA_INVITE_DISMISSED_KEY } from './startEmptyUtils';

// Largura do cartão da semana conforme o que divide a linha com ele (clima e convite do Jira são opcionais)
const WEEK_SPAN: Readonly<Record<number, string>> = {
  5: 'xl:col-span-5',
  8: 'xl:col-span-8',
  9: 'xl:col-span-9',
  12: 'xl:col-span-12'
};

const readInviteDismissed = (): boolean => {
  try {
    return localStorage.getItem(JIRA_INVITE_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
};

const NewsStrip: React.FC<{
  news: { version: string; items: ChangelogHighlight[] };
  onWhatsNew: () => void;
}> = ({ news, onWhatsNew }) => (
  <section
    aria-label="Novidades desta versão"
    className="shrink-0 min-h-10 px-4 sm:px-5 rounded-2xl border border-border bg-card flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-xs sm:text-sm min-w-0"
  >
    <span className="font-mono text-2xs font-bold tracking-[0.14em] uppercase text-primary shrink-0">Novo · v{news.version}</span>
    <span className="flex-1 min-w-0 truncate text-muted-foreground">
      {news.items
        .slice(0, 3)
        .map((i) => i.title)
        .join(' · ')}
    </span>
    <button
      type="button"
      onClick={onWhatsNew}
      className="min-h-7 shrink-0 flex items-center gap-1 text-xs font-bold text-primary cursor-pointer hover:underline"
    >
      Ver todas <ArrowRight className="w-3.5 h-3.5" />
    </button>
  </section>
);

/**
 * Tela de início: o que é útil ver ao abrir o Hub, num relance. Com o Jira, onde parei e o Jira do dia em cima; sem ele,
 * os repositórios a retomar e os módulos mais usados, mais um convite para ligar o Jira que dá para dispensar. Embaixo a
 * semana, o PC e o clima (se houver cidade), e as novidades da versão numa faixa. Cada cartão aparece quando o dado
 * chega; nenhum impede de entrar. Sem Jira as linhas têm a altura do conteúdo: esticadas, sobrava cartão em branco.
 *
 * Os cartões são células de um painel só: a grade tem 1px de vão sobre o fundo da cor da borda, e esse vão é o fio entre
 * as células. Por isso cada linha precisa somar a largura inteira (6 colunas no sm, 12 no xl); uma célula faltando
 * deixaria um bloco da cor da borda no lugar.
 */
export const SplashStartPanel: React.FC<{
  data: StartScreenData;
  news: { version: string; items: ChangelogHighlight[] } | null;
  onOpenTab: (tab: string) => void;
  onWhatsNew: () => void;
}> = ({ data, news, onOpenTab, onWhatsNew }) => {
  const jira = data.jira;
  const [inviteDismissed, setInviteDismissed] = useState(readInviteDismissed);
  // Enquanto o Jira não responde vale o que ele era da última vez: assim a grade não troca de desenho no meio da abertura
  const jiraLayout = jira ? jira.configured : data.jiraExpected;
  const weatherOn = !!data.city;
  const showInvite = !jiraLayout && jira !== null && !inviteDismissed;
  const weekSpan = WEEK_SPAN[12 - (weatherOn ? 4 : 0) - (showInvite ? 3 : 0)];
  const dismissInvite = () => {
    setInviteDismissed(true);
    try {
      localStorage.setItem(JIRA_INVITE_DISMISSED_KEY, '1');
    } catch {
      // sem localStorage o convite só volta na próxima abertura
    }
  };
  return (
    <div className={`w-full flex-1 min-h-0 flex flex-col gap-3 ${jiraLayout ? '' : 'min-[90rem]:justify-center'}`}>
      <section
        aria-label="Tela de início"
        className={`grid grid-cols-1 sm:grid-cols-6 xl:grid-cols-12 gap-px bg-border border border-border rounded-3xl overflow-hidden shadow-xl shadow-foreground/5 ${
          jiraLayout
            ? 'xl:flex-1 xl:auto-rows-[minmax(12rem,1fr)] [@media(max-height:900px)]:xl:auto-rows-[minmax(10rem,1fr)]'
            : 'xl:auto-rows-[minmax(13rem,auto)] [@media(max-height:900px)]:xl:auto-rows-[minmax(10rem,auto)]'
        }`}
      >
        {jiraLayout ? (
          <>
            {jira?.success ? (
              <>
                <StartContinueCard jira={jira} className="sm:col-span-3 xl:col-span-5" />
                <StartJiraCard jira={jira} className="sm:col-span-3 xl:col-span-4" />
              </>
            ) : (
              <StartJiraNotice jira={jira} onRetry={data.reloadJira} className="sm:col-span-6 xl:col-span-9" />
            )}
            <StartEnvCard data={data} onOpenTab={onOpenTab} className="sm:col-span-6 xl:col-span-3" />
            <StartWeekCard data={data} onOpenTab={onOpenTab} className={`sm:col-span-6 ${weatherOn ? 'xl:col-span-5' : 'xl:col-span-9'}`} />
            <StartPcCard data={data} className={`${weatherOn ? 'sm:col-span-3' : 'sm:col-span-6'} xl:col-span-3`} />
            {weatherOn && <SplashWeatherCard data={data} className="sm:col-span-3 xl:col-span-4" />}
          </>
        ) : (
          <>
            <StartShortcutsCard data={data} onOpenTab={onOpenTab} className="sm:col-span-6 xl:col-span-5" />
            <StartEnvCard data={data} onOpenTab={onOpenTab} className="sm:col-span-3 xl:col-span-4" />
            <StartPcCard data={data} className="sm:col-span-3 xl:col-span-3" />
            <StartWeekCard data={data} onOpenTab={onOpenTab} className={`sm:col-span-6 ${weekSpan}`} />
            {weatherOn && <SplashWeatherCard data={data} className={`${showInvite ? 'sm:col-span-3' : 'sm:col-span-6'} xl:col-span-4`} />}
            {showInvite && (
              <StartJiraInvite
                onOpenTab={onOpenTab}
                onDismiss={dismissInvite}
                className={`${weatherOn ? 'sm:col-span-3' : 'sm:col-span-6'} xl:col-span-3`}
              />
            )}
          </>
        )}
      </section>
      {news && news.items.length > 0 && <NewsStrip news={news} onWhatsNew={onWhatsNew} />}
    </div>
  );
};
