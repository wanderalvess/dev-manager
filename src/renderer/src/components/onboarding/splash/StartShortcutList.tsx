import React from 'react';
import { Sparkles } from 'lucide-react';
import { hiveShortcuts } from './startHomeUtils';
import { shortcutDetail, shortcutIcon } from './startShortcutMeta';
import { START_CARD, START_ROW } from './startCardStyles';
import { StartCardHeader } from './StartCardHeader';
import type { StartScreenData } from './useStartScreenData';

/** Em janela estreita a colmeia não cabe com os nomes: os mesmos atalhos viram uma lista no alto do painel. */
export const StartShortcutList: React.FC<{ data: StartScreenData; onOpenTab: (tab: string) => void; className?: string }> = ({
  data,
  onOpenTab,
  className = ''
}) => {
  const items = hiveShortcuts(data.week?.summary ?? null, data.disabledModules, data.userRole);
  return (
    <article aria-label="Atalhos da semana" className={`${START_CARD} ${className}`}>
      <StartCardHeader icon={Sparkles} title="Atalhos da semana" />
      <ul className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-2">
        {items.map((item) => {
          const Icon = shortcutIcon(item.tab);
          return (
            <li key={item.tab}>
              <button type="button" onClick={() => onOpenTab(item.tab)} className={`${START_ROW} w-full text-left cursor-pointer`}>
                <Icon className={`w-4 h-4 shrink-0 ${item.runs > 0 ? 'text-primary' : 'text-muted-foreground'}`} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-xs font-bold truncate">{item.label}</span>
                  <span className="block text-2xs text-muted-foreground truncate">{shortcutDetail(item)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </article>
  );
};
