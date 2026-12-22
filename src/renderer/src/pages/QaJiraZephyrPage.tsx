import React, { useState } from 'react';
import { Plug } from 'lucide-react';
import { QaPromptPanel } from '../components/qaZephyr/QaPromptPanel';
import { CHIP } from '../components/qaZephyr/styles';
import { ZephyrPublishPanel } from '../components/qaZephyr/ZephyrPublishPanel';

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
    <div className="h-full overflow-y-auto bg-background">
      <div className="p-6 space-y-5 max-w-4xl mx-auto">
        <h1 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Plug className="w-5 h-5" /> Jira & Zephyr
        </h1>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Modo">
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
        {/* As duas abas ficam montadas: trocar de aba não perde o que foi digitado */}
        <div hidden={tab !== 'publish'}>
          <ZephyrPublishPanel isActive={isActive} onOpenHelp={onOpenHelp} onOpenTokenSettings={onOpenTokenSettings} />
        </div>
        <div hidden={tab !== 'prompt'}>
          <QaPromptPanel isActive={isActive} />
        </div>
      </div>
    </div>
  );
};
