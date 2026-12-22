import React, { useState } from 'react';
import { Plug } from 'lucide-react';
import { QaPromptPanel } from '../components/qaZephyr/QaPromptPanel';
import { CHIP } from '../components/qaZephyr/styles';
import { ZephyrPublishPanel } from '../components/qaZephyr/ZephyrPublishPanel';
import { PageHeader } from '../components/ui/PageHeader';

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
    <div className="h-full w-full flex flex-col px-4 py-3 md:px-5 md:py-4 gap-4 overflow-y-auto lg:overflow-hidden bg-background">
      <PageHeader
        title="Jira & Zephyr"
        icon={Plug}
        description="Publique casos e ciclos no Zephyr ou monte o prompt para o Copilot."
        className="shrink-0"
        actions={
          <div className="flex gap-2" role="tablist" aria-label="Modo">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`${CHIP} ${tab === t.id ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />
      {/* As duas abas ficam montadas: trocar de aba não perde o que foi digitado */}
      <div className={tab === 'publish' ? 'lg:flex-1 lg:min-h-0' : 'hidden'}>
        <ZephyrPublishPanel isActive={isActive} onOpenHelp={onOpenHelp} onOpenTokenSettings={onOpenTokenSettings} />
      </div>
      <div className={tab === 'prompt' ? 'lg:flex-1 lg:min-h-0' : 'hidden'}>
        <QaPromptPanel isActive={isActive} />
      </div>
    </div>
  );
};
