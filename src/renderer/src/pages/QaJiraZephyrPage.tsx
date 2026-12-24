import React, { useState } from 'react';
import { QaPromptPanel } from '../components/qaZephyr/QaPromptPanel';
import { ZephyrPublishPanel } from '../components/qaZephyr/ZephyrPublishPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { UnderlineTabs } from '../components/ui/UnderlineTabs';

const TABS = [
  { id: 'publish', label: 'Publicar no Zephyr' },
  { id: 'prompt', label: 'Prompt para o Copilot' }
] as const;
type TabId = (typeof TABS)[number]['id'];

interface Props {
  isActive?: boolean;
  onOpenHelp?: () => void;
  onOpenTokenSettings?: () => void;
}

/** Publicar casos e ciclos direto pelo MCP do Zephyr, ou montar o prompt para o Copilot fazer o trabalho. */
export const QaJiraZephyrPage: React.FC<Props> = ({ isActive = true, onOpenHelp, onOpenTokenSettings }) => {
  const [tab, setTab] = useState<TabId>('publish');
  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4 overflow-y-auto lg:overflow-hidden bg-background">
      <PageHeader
        page="qa-jira-zephyr"
        description="Casos e ciclos de teste a partir de uma issue"
        tabs={<UnderlineTabs<TabId> tabs={TABS} active={tab} onChange={setTab} ariaLabel="Modo" />}
      />
      {/* As duas abas ficam montadas: trocar de aba não perde o que foi digitado */}
      <div className={tab === 'publish' ? 'lg:flex-1 lg:min-h-0' : 'hidden'}>
        <ZephyrPublishPanel isActive={isActive} onOpenHelp={onOpenHelp} onOpenTokenSettings={onOpenTokenSettings} />
      </div>
      <div className={tab === 'prompt' ? 'lg:flex-1 lg:min-h-0' : 'hidden'}>
        <QaPromptPanel isActive={isActive} onOpenTokenSettings={onOpenTokenSettings} />
      </div>
    </div>
  );
};
