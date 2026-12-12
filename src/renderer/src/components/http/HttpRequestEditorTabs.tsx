import React, { useState } from 'react';
import { HttpRequestItem } from '../../../../shared/types';
import { HttpKeyValueEditor } from './HttpKeyValueEditor';
import { HttpAuthPanel } from './HttpAuthPanel';
import { HttpBodyPanel } from './HttpBodyPanel';

interface HttpRequestEditorTabsProps {
  request: HttpRequestItem;
  onRequestChange: (updated: HttpRequestItem) => void;
  activeToken?: string;
  /** Abre as variáveis do ambiente já na TOKEN. */
  onLoginWinThorPrompt?: () => void;
}

type TabType = 'params' | 'headers' | 'auth' | 'body';

const TAB_BASE = 'px-3 h-9 text-[13px] font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5';

export const HttpRequestEditorTabs: React.FC<HttpRequestEditorTabsProps> = ({
  request,
  onRequestChange,
  activeToken,
  onLoginWinThorPrompt
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('params');

  const updateField = <K extends keyof HttpRequestItem>(field: K, value: HttpRequestItem[K]) => {
    onRequestChange({ ...request, [field]: value });
  };

  const authType = request.auth?.type || 'inherit';
  const bodyMode = request.body?.mode || 'none';

  // Cada aba diz o que carrega: quantidade de itens ativos ou um ponto quando há configuração
  const tabs: Array<{ id: TabType; label: string; badge?: string; dot?: boolean }> = [
    { id: 'params', label: 'Params', badge: String(request.params?.filter((p) => p.enabled && p.key).length || '') },
    { id: 'headers', label: 'Headers', badge: String(request.headers?.filter((h) => h.enabled && h.key).length || '') },
    { id: 'auth', label: 'Auth', dot: authType !== 'none' },
    { id: 'body', label: 'Body', dot: bodyMode !== 'none' }
  ];

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-background">
      <div role="tablist" className="flex items-center gap-1 px-3 border-b border-border bg-card/40">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`${TAB_BASE} ${
              activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
            {tab.badge && <span className="px-1.5 rounded-full bg-primary/15 text-primary text-[11px] font-mono">{tab.badge}</span>}
            {tab.dot && <span className="w-1.5 h-1.5 rounded-full bg-success" aria-label="configurado" />}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-hidden">
        {activeTab === 'params' && (
          <HttpKeyValueEditor
            items={request.params || []}
            onChange={(items) => updateField('params', items)}
            keyLabel="Parâmetro"
            itemLabel="parâmetro"
            keyPlaceholder="Parâmetro (ex: filial)"
            valuePlaceholder="Valor (ex: 1)"
          />
        )}
        {activeTab === 'headers' && (
          <HttpKeyValueEditor
            items={request.headers || []}
            onChange={(items) => updateField('headers', items)}
            keyLabel="Header"
            itemLabel="header"
            keyPlaceholder="Header (ex: Content-Type)"
            valuePlaceholder="Valor (ex: application/json)"
          />
        )}
        {activeTab === 'auth' && (
          <HttpAuthPanel
            auth={request.auth || { type: 'inherit' }}
            onChange={(auth) => updateField('auth', auth)}
            activeToken={activeToken}
            onOpenTokenVariable={onLoginWinThorPrompt}
          />
        )}
        {activeTab === 'body' && (
          <HttpBodyPanel body={request.body || { mode: 'none' }} onChange={(body) => updateField('body', body)} />
        )}
      </div>
    </div>
  );
};
