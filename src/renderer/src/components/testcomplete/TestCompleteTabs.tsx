import React from 'react';
import { FileBarChart, ListOrdered, Settings2 } from 'lucide-react';

export type TestCompleteTab = 'logs' | 'steps' | 'settings';

const TABS = [
  { id: 'logs', label: 'Comparar logs', icon: FileBarChart },
  { id: 'steps', label: 'Passo a passo', icon: ListOrdered },
  { id: 'settings', label: 'Configurações', icon: Settings2 }
] as const;

export const TestCompleteTabs: React.FC<{ tab: TestCompleteTab; onChange: (tab: TestCompleteTab) => void }> = ({ tab, onChange }) => (
  <div role="tablist" aria-label="Seções do TestComplete" className="border-b border-border bg-card px-4 md:px-5 flex items-center gap-6 shrink-0">
    {TABS.map(({ id, label, icon: Icon }) => (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={tab === id}
        onClick={() => onChange(id)}
        className={`py-2.5 text-sm whitespace-nowrap flex items-center gap-2 cursor-pointer border-b-2 -mb-px transition-colors ${
          tab === id ? 'text-foreground font-medium border-primary' : 'text-muted-foreground hover:text-foreground border-transparent'
        }`}
      >
        <Icon className="w-3.5 h-3.5" /> {label}
      </button>
    ))}
  </div>
);
