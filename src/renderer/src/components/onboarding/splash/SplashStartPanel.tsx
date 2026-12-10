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

// Os cartões entram um depois do outro, da esquerda para a direita e de cima para baixo
const CARDS_IN =
  '[&>*]:animate-start-card [&>*:nth-child(1)]:[animation-delay:80ms] [&>*:nth-child(2)]:[animation-delay:140ms] [&>*:nth-child(3)]:[animation-delay:200ms] [&>*:nth-child(4)]:[animation-delay:260ms] [&>*:nth-child(5)]:[animation-delay:320ms] [&>*:nth-child(6)]:[animation-delay:380ms]';

const NewsStrip: React.FC<{
  news: { version: string; items: ChangelogHighlight[] };
  onWhatsNew: () => void;
}> = ({ news, onWhatsNew }) => (
  <section
    aria-label="Novidades desta versão"
    className="min-h-9 px-4 rounded-xl border border-border bg-card/80 backdrop-blur animate-start-card [animation-delay:440ms] flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-xs sm:text-sm min-w-0 shadow-sm"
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
    <div className="w-full flex-1 min-h-0 flex flex-col gap-3 sm:gap-3.5">
      <section
        aria-label="Tela de início"
        className={`grid grid-cols-1 sm:grid-cols-6 xl:grid-cols-12 gap-3 sm:gap-3.5 2xl:gap-5 [@media(max-height:900px)]:gap-2.5 ${
          jiraLayout
            ? 'xl:flex-1 xl:auto-rows-[minmax(12rem,1fr)] [@media(max-height:900px)]:xl:auto-rows-[minmax(10rem,1fr)]'
            : 'xl:auto-rows-[minmax(12rem,auto)] [@media(max-height:900px)]:xl:auto-rows-[minmax(10rem,auto)]'
        } ${CARDS_IN}`}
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
