import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { OpenTabs } from '../../../hooks/app/useOpenTabs';
import { splitTabs } from '../../../utils/openTabs';
import { getTabInfo } from './tabInfo';
import { useTabActivities } from '../../../hooks/app/useTabActivity';
import { summarizeTabActivity } from '../../../utils/tabActivity';
import { TabActivityDot } from './TabActivityDot';
import { TabItem } from './TabItem';
import { TabMenuButton, TabPopover } from './TabPopover';

interface TabStripProps {
  activeTab: string;
  onSelect: (tab: string) => void;
  openTabs: OpenTabs;
}

/** Largura reservada por aba no cálculo de quantas cabem, e a do botão "+N telas". */
const TAB_WIDTH = 126;
const MORE_WIDTH = 96;

interface Menu {
  id: string;
  x: number;
  y: number;
}

/** Faixa das páginas abertas, entre o cabeçalho e o conteúdo (a partir de lg, como o menu lateral). */
export const TabStrip: React.FC<TabStripProps> = ({ activeTab, onSelect, openTabs }) => {
  const { tabs, close, closeOthers, closeToTheRight, move } = openTabs;
  const barRef = useRef<HTMLDivElement>(null);
  const dragged = useRef<string | null>(null);
  const [max, setMax] = useState(12);
  const [overflow, setOverflow] = useState<{ x: number; y: number } | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const measure = () => setMax(Math.floor((bar.clientWidth - MORE_WIDTH) / TAB_WIDTH));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  const closeOverflow = useCallback(() => setOverflow(null), []);
  const closeMenu = useCallback(() => setMenu(null), []);
  const { visible, hidden } = splitTabs(tabs, activeTab, max);
  const activities = useTabActivities();
  // O botão "+N telas" também avisa, senão a gravação de uma aba escondida passa despercebida
  const hiddenActivity = hidden.map((id) => summarizeTabActivity(activities, id)).find((activity) => !!activity);
  const run = (action: (id: string) => void, id: string) => {
    action(id);
    setMenu(null);
  };

  return (
    <div
      ref={barRef}
      className="hidden lg:flex items-end h-10 shrink-0 px-3 gap-1.5 bg-muted border-b border-border/80 relative z-20"
    >
      <div role="tablist" aria-label="Páginas abertas" className="flex items-end gap-0.5 min-w-0 flex-1">
        {visible.map((id) => {
          const info = getTabInfo(id);
          if (!info) return null;
          return (
            <TabItem
              key={id}
              info={info}
              isActive={id === activeTab}
              closable={tabs.length > 1}
              activity={summarizeTabActivity(activities, id)}
              onSelect={() => onSelect(id)}
              onClose={() => close(id)}
              onMenu={(e) => {
                e.preventDefault();
                setOverflow(null);
                setMenu({ id, x: Math.min(e.clientX, window.innerWidth - 250), y: e.clientY });
              }}
              onDragStart={() => (dragged.current = id)}
              onDrop={() => dragged.current && move(dragged.current, id)}
            />
          );
        })}
      </div>

      {hidden.length > 0 && (
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={!!overflow}
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setOverflow(overflow ? null : { x: Math.max(8, box.right - 240), y: box.bottom + 4 });
          }}
          // Não deixa o clique fora da caixa fechar e o próprio botão reabrir
          onMouseDown={(e) => e.stopPropagation()}
          className="h-7 mb-1.5 px-2.5 shrink-0 rounded-lg border border-border/80 bg-card text-xs font-semibold text-foreground whitespace-nowrap cursor-pointer hover:bg-muted"
        >
          +{hidden.length} {hidden.length === 1 ? 'tela' : 'telas'}
          {hiddenActivity && (
            <span className="ml-1.5 inline-flex align-middle">
              <TabActivityDot activity={hiddenActivity} />
            </span>
          )}
        </button>
      )}

      {overflow && hidden.length > 0 && (
        <TabPopover label="Outras páginas abertas" style={{ left: overflow.x, top: overflow.y }} onClose={closeOverflow}>
          {hidden.map((id) => {
            const info = getTabInfo(id);
            if (!info) return null;
            const Icon = info.icon;
            const activity = summarizeTabActivity(activities, id);
            return (
              <div key={id} className="flex items-center gap-1">
                <TabMenuButton
                  onClick={() => {
                    onSelect(id);
                    setOverflow(null);
                  }}
                >
                  <Icon aria-hidden="true" className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{info.label}</span>
                  {activity && <TabActivityDot activity={activity} />}
                </TabMenuButton>
                <button
                  type="button"
                  aria-label={`Fechar ${info.label}`}
                  onClick={() => close(id)}
                  className="w-7 h-7 shrink-0 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </TabPopover>
      )}

      {menu && (
        <TabPopover label="Ações da aba" style={{ left: menu.x, top: menu.y }} onClose={closeMenu}>
          <TabMenuButton disabled={tabs.length === 1} onClick={() => run(close, menu.id)}>
            Fechar
          </TabMenuButton>
          <TabMenuButton disabled={tabs.length === 1} onClick={() => run(closeOthers, menu.id)}>
            Fechar as outras
          </TabMenuButton>
          <TabMenuButton disabled={tabs.indexOf(menu.id) === tabs.length - 1} onClick={() => run(closeToTheRight, menu.id)}>
            Fechar as da direita
          </TabMenuButton>
        </TabPopover>
      )}
    </div>
  );
};
