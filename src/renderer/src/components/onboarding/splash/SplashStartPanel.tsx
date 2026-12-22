import React, { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { ChangelogHighlight } from '../../../utils/changelogUtils';
import type { StartScreenData } from './useStartScreenData';
import { SplashWeatherCard } from './SplashWeatherCard';
import { StartContinueCard, StartJiraCard, StartJiraNotice } from './StartJiraCards';
import { StartEnvCard, StartPcCard } from './StartStatusCards';
import { StartWeekCard } from './StartWeekCard';
import { StartShortcutsCard } from './StartShortcutsCard';
import { StartJiraInvite } from './StartInviteCards';
import { JIRA_INVITE_DISMISSED_KEY } from './startEmptyUtils';

// Largura do cartão da semana conforme o que divide a linha com ele (clima e convite do Jira são opcionais)
const WEEK_SPAN: Readonly<Record<number, string>> = {
  5: 'min-[75rem]:col-span-5',
  8: 'min-[75rem]:col-span-8',
  9: 'min-[75rem]:col-span-9',
  12: 'min-[75rem]:col-span-12'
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
    className="shrink-0 px-4 py-2 rounded-xl border border-border/70 bg-card/80 backdrop-blur-md flex items-center gap-3 text-xs min-w-0"
  >
    <span className="shrink-0 px-2 py-1 rounded-full bg-primary/10 text-primary text-2xs font-bold leading-none flex items-center gap-1">
      <Sparkles className="w-3 h-3" aria-hidden="true" /> NOVO
    </span>
    <span className="shrink-0 font-semibold tabular-nums">v{news.version}</span>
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
 * Bento Grid: cartões independentes com 16px de vão. Cada linha soma a largura inteira (6 colunas, ou 12 a partir de 75rem) para não
 * sobrar buraco. A partir de 75rem, com o Jira, as duas linhas dividem a altura da janela e a tela não rola.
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
    <div className={`w-full flex-1 min-h-0 flex flex-col gap-4 [@media(max-height:800px)]:gap-3 ${jiraLayout ? '' : 'min-[75rem]:justify-center'}`}>
      <section
        aria-label="Tela de início"
        className={`grid grid-cols-1 sm:grid-cols-6 min-[75rem]:grid-cols-12 gap-4 [@media(max-height:800px)]:gap-3 ${
          jiraLayout
            ? 'auto-rows-[minmax(15rem,auto)] min-[75rem]:flex-1 min-[75rem]:min-h-0 min-[75rem]:auto-rows-[minmax(0,1fr)] [@media(min-width:75rem)_and_(min-height:850px)]:grid-rows-[minmax(0,4fr)_minmax(0,5fr)]'
            : 'auto-rows-[minmax(13rem,auto)] min-[75rem]:auto-rows-[minmax(17rem,auto)] [@media(min-width:75rem)_and_(max-height:800px)]:auto-rows-[minmax(14rem,auto)]'
        }`}
      >
        {jiraLayout ? (
          <>
            {jira?.success ? (
              <>
                <StartContinueCard jira={jira} className="sm:col-span-3 min-[75rem]:col-span-5" />
                <StartJiraCard jira={jira} className="sm:col-span-3 min-[75rem]:col-span-4" />
              </>
            ) : (
              <StartJiraNotice jira={jira} onRetry={data.reloadJira} className="sm:col-span-6 min-[75rem]:col-span-9" />
            )}
            <StartEnvCard data={data} onOpenTab={onOpenTab} className="sm:col-span-6 min-[75rem]:col-span-3" />
            <StartWeekCard data={data} onOpenTab={onOpenTab} className={`sm:col-span-6 ${weatherOn ? 'min-[75rem]:col-span-5' : 'min-[75rem]:col-span-9'}`} />
            <StartPcCard data={data} className={`${weatherOn ? 'sm:col-span-3' : 'sm:col-span-6'} min-[75rem]:col-span-3`} />
            {weatherOn && <SplashWeatherCard data={data} className="sm:col-span-3 min-[75rem]:col-span-4" />}
          </>
        ) : (
          <>
            <StartShortcutsCard data={data} onOpenTab={onOpenTab} className="sm:col-span-6 min-[75rem]:col-span-5" />
            <StartEnvCard data={data} onOpenTab={onOpenTab} className="sm:col-span-3 min-[75rem]:col-span-4" />
            <StartPcCard data={data} className="sm:col-span-3 min-[75rem]:col-span-3" />
            <StartWeekCard data={data} onOpenTab={onOpenTab} className={`sm:col-span-6 ${weekSpan}`} />
            {weatherOn && <SplashWeatherCard data={data} className={`${showInvite ? 'sm:col-span-3' : 'sm:col-span-6'} min-[75rem]:col-span-4`} />}
            {showInvite && (
              <StartJiraInvite
                onOpenTab={onOpenTab}
                onDismiss={dismissInvite}
                className={`${weatherOn ? 'sm:col-span-3' : 'sm:col-span-6'} min-[75rem]:col-span-3`}
              />
            )}
          </>
        )}
      </section>
      {news && news.items.length > 0 && <NewsStrip news={news} onWhatsNew={onWhatsNew} />}
    </div>
  );
};
