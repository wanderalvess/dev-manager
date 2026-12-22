import React from 'react';
import { docsAreaOf, type DocsSection } from '../../utils/docsAreas';

/** Abas das telas de uma mesma área do menu. Área de uma tela só não mostra nada. */
export const DocsAreaTabs: React.FC<{ section: DocsSection; onChange: (section: DocsSection) => void }> = ({ section, onChange }) => {
  const area = docsAreaOf(section);
  if (area.tabs.length < 2) return null;
  return (
    <nav aria-label={area.label} className="shrink-0 flex gap-1 border-b border-border overflow-x-auto overflow-y-hidden">
      {area.tabs.map((tab) => {
        const active = tab.section === section;
        return (
          <button
            key={tab.section}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onChange(tab.section)}
            className={`px-3 py-2 -mb-px border-b-2 text-sm whitespace-nowrap cursor-pointer transition-colors ${
              active ? 'border-primary text-foreground font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground font-medium'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
};
