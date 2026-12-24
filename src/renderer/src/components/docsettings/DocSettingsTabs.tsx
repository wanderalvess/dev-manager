import React from 'react';
import { FolderOpen, Globe } from 'lucide-react';

export type DocSettingsTab = 'folders' | 'sources';

interface DocSettingsTabsProps {
  activeTab: DocSettingsTab;
  onChange: (tab: DocSettingsTab) => void;
  foldersCount: number;
  sourcesCount: number;
}

const BASE_TAB = 'px-3.5 py-2 text-xs font-bold rounded-t-xl transition-all flex items-center gap-2 border-b-2 cursor-pointer';
const COUNT_BADGE = 'text-2xs font-mono px-1.5 py-0.2 rounded-full bg-muted text-muted-foreground font-semibold';

export const DocSettingsTabs: React.FC<DocSettingsTabsProps> = ({ activeTab, onChange, foldersCount, sourcesCount }) => {
  const tabs = [
    { id: 'folders', label: 'Pastas e Git', icon: FolderOpen, count: foldersCount },
    { id: 'sources', label: 'Confluence e Jira', icon: Globe, count: sourcesCount }
  ] as const;
  return (
    <div role="tablist" className="flex border-b border-border bg-muted/20 px-5 pt-2.5 gap-2 shrink-0 overflow-x-auto">
      {tabs.map(({ id, label, icon: Icon, count }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={`${BASE_TAB} ${
              active
                ? 'border-primary text-foreground bg-card shadow-2xs'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-card/40'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${active ? 'text-primary' : 'text-muted-foreground'}`} />
            <span>{label}</span>
            <span className={COUNT_BADGE}>{count}</span>
          </button>
        );
      })}
    </div>
  );
};
