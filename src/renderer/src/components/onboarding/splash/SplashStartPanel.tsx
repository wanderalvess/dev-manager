import React, { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { ChangelogHighlight } from '../../../utils/changelogUtils';
import type { StartScreenData } from './useStartScreenData';
import { StartContinueCard, StartJiraCard, StartJiraNotice } from './StartJiraCards';
import { StartEnvCard } from './StartEnvCard';
import { StartPcCard } from './StartPcCard';
import { StartRetomarCard } from './StartRetomarCard';
import { StartShortcutList } from './StartShortcutList';
import { StartWeekCard } from './StartWeekCard';
import { StartJiraInvite } from './StartInviteCards';
import { JIRA_INVITE_DISMISSED_KEY } from './startEmptyUtils';

// Alturas das linhas em cada variação do painel: dividem a altura da janela, com um mínimo abaixo do qual ele rola
const ROWS = {
  jira: 'min-[75rem]:grid-rows-[minmax(14rem,31fr)_minmax(11.5rem,26fr)_minmax(10.5rem,24fr)_auto]',
  invite: 'min-[75rem]:grid-rows-[minmax(14rem,29fr)_minmax(15rem,34fr)_minmax(min-content,18fr)_auto]',
  plain: 'min-[75rem]:grid-rows-[minmax(14rem,1fr)_minmax(15rem,1fr)_auto]'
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
  <section aria-label="Novidades desta versão" className="sm:col-span-2 bg-card min-h-13 px-6 py-2.5 flex items-center gap-4 text-xs min-w-0">
    <span className="shrink-0 flex items-center gap-2 font-bold tabular-nums">
      <Sparkles className="w-4 h-4 text-primary" aria-hidden="true" /> Novidades da versão {news.version}
    </span>
    <ul className="flex-1 min-w-0 m-0 p-0 list-none flex items-center overflow-hidden text-muted-foreground">
      {news.items.slice(0, 3).map((item) => (
        <li key={item.title} className="min-w-0 truncate px-4 border-l border-border first:shrink-0 first:max-w-[55%]">
          {item.title}
        </li>
      ))}
    </ul>
    <button type="button" onClick={onWhatsNew} className="min-h-7 shrink-0 flex items-center gap-1 text-xs font-bold text-primary cursor-pointer hover:underline">
      Ver todas <ArrowRight className="w-3.5 h-3.5" />
    </button>
  </section>
);

/**
 * O dia num painel só, dividido por fios. Com o Jira: onde parei, o Jira de hoje, ambientes, o PC e a semana na largura
 * toda. Sem ele: os repositórios a retomar, ambientes, a semana, o PC e um convite para ligar o Jira que dá para
 * dispensar. Embaixo, as novidades da versão. Cada célula aparece quando o dado chega; nenhuma impede de entrar.
 * Em janela estreita (menos de 75rem) entram os atalhos no alto, no lugar da colmeia.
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
  const showInvite = !jiraLayout && jira !== null && !inviteDismissed;
  const gitOn = !data.disabledModules.includes('git');
  const dismissInvite = () => {
    setInviteDismissed(true);
    try {
      localStorage.setItem(JIRA_INVITE_DISMISSED_KEY, '1');
    } catch {
      // sem localStorage o convite só volta na próxima abertura
    }
  };
  return (
    <section aria-label="Tela de início" className="w-full min-[60rem]:flex-1 min-[60rem]:min-h-0 min-[60rem]:overflow-y-auto rounded-3xl border border-border bg-card">
      <div className={`min-h-full grid grid-cols-1 sm:grid-cols-2 content-start min-[75rem]:content-stretch gap-px bg-border ${ROWS[jiraLayout ? 'jira' : showInvite ? 'invite' : 'plain']}`}>
        <StartShortcutList data={data} onOpenTab={onOpenTab} className="sm:col-span-2 min-[75rem]:hidden" />
        {jiraLayout ? (
          <>
            {jira?.success ? (
              <>
                <StartContinueCard jira={jira} />
                <StartJiraCard jira={jira} />
              </>
            ) : (
              <StartJiraNotice jira={jira} onRetry={data.reloadJira} className="sm:col-span-2" />
            )}
            <StartEnvCard data={data} onOpenTab={onOpenTab} />
            <StartPcCard data={data} />
            <StartWeekCard data={data} onOpenTab={onOpenTab} wide className="sm:col-span-2" />
          </>
        ) : (
          <>
            {gitOn && <StartRetomarCard data={data} onOpenTab={onOpenTab} />}
            <StartEnvCard data={data} onOpenTab={onOpenTab} className={gitOn ? '' : 'sm:col-span-2'} />
            <StartWeekCard data={data} onOpenTab={onOpenTab} />
            <StartPcCard data={data} />
            {showInvite && <StartJiraInvite onOpenTab={onOpenTab} onDismiss={dismissInvite} className="sm:col-span-2" />}
          </>
        )}
        {news && news.items.length > 0 && <NewsStrip news={news} onWhatsNew={onWhatsNew} />}
      </div>
    </section>
  );
};
