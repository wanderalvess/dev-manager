import React from 'react';
import { Boxes } from 'lucide-react';
import { HELP_OVERVIEW_MODULES } from '../../../utils/helpOverviewModules';
import { HelpOverviewSectionHeader } from './HelpOverviewSectionHeader';

interface HelpOverviewModulesProps {
  /** Abre o cartão da tela no Guia dos módulos. */
  onOpenModule: (pageId: string) => void;
}

export const HelpOverviewModules: React.FC<HelpOverviewModulesProps> = ({ onOpenModule }) => (
  <section className="cockpit-panel rounded-[14px] p-5 border border-border shadow-xs space-y-3.5">
    <HelpOverviewSectionHeader icon={Boxes} title="O que cada tela faz" subtitle="Clique para ver os recursos" />

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5 gap-3">
      {HELP_OVERVIEW_MODULES.map(({ id, label, icon: Icon, description, shortcut }) => (
        <button
          key={id}
          type="button"
          onClick={() => onOpenModule(id)}
          className="p-3 rounded-xl bg-card/60 border border-border hover:border-primary/50 transition-colors cursor-pointer group flex items-start justify-between gap-3 text-left"
        >
          <span className="space-y-1 min-w-0">
            <span className="flex items-center gap-1.5">
              <Icon className="w-4 h-4 text-primary shrink-0" />
              <span className="text-xs font-bold text-foreground group-hover:text-primary transition-colors truncate">{label}</span>
            </span>
            <span className="block text-xs text-muted-foreground line-clamp-2">{description}</span>
          </span>
          {shortcut && (
            <kbd className="px-2 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold shrink-0">
              {shortcut}
            </kbd>
          )}
        </button>
      ))}
    </div>
  </section>
);
