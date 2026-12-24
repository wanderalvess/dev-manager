import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { LucideIcon } from 'lucide-react';
import { EscapeToClose } from '../ui/EscapeToClose';
import { clampContextMenuPosition } from '../../utils/resultsGridUtils';

export type DbMenuEntry =
  | {
      label: string;
      icon: LucideIcon;
      onSelect: () => void;
      hint?: string;
      tone?: 'danger';
      disabled?: boolean;
    }
  | { section: string };

interface DbContextMenuProps {
  x: number;
  y: number;
  title: string;
  entries: DbMenuEntry[];
  onClose: () => void;
}

/** Menu de ações do Banco (tabela na lateral, célula na grade): cabe sempre na janela e anda com as setas do teclado. */
export const DbContextMenu: React.FC<DbContextMenuProps> = ({ x, y, title, entries, onClose }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setPosition(clampContextMenuPosition(x, y, window.innerWidth, window.innerHeight, { width: el.offsetWidth + 8, height: el.offsetHeight + 8 }));
    // A altura muda quando um item chega depois (as chaves do banco, por exemplo)
  }, [x, y, entries.length]);

  // Só depois de posicionado: enquanto está invisível (sendo medido) o navegador recusa o foco
  const isPlaced = position !== null;
  useEffect(() => {
    if (!isPlaced) return undefined;
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => {
      // Só devolve o foco se ninguém (um modal aberto pela ação, por exemplo) já o pegou
      if (opener && document.contains(opener) && (document.activeElement === document.body || !document.activeElement)) opener.focus();
    };
  }, [isPlaced]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const items = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []);
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const target =
      e.key === 'ArrowDown' ? (index + 1) % items.length
      : e.key === 'ArrowUp' ? (index <= 0 ? items.length - 1 : index - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? items.length - 1
      : -1;
    if (target < 0) return;
    e.preventDefault();
    items[target].focus();
  };

  return createPortal(
    <>
      <div
        // eslint-disable-next-line no-restricted-syntax -- menu de clique-fora, não é diálogo
        className="fixed inset-0 z-40 cursor-default"
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <EscapeToClose onEscape={onClose} />
      <div
        ref={ref}
        role="menu"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        style={position ?? { top: y, left: x, visibility: 'hidden' }}
        className="fixed z-50 w-64 max-h-[calc(100vh-16px)] overflow-y-auto bg-popover text-popover-foreground rounded-lg shadow-lg border border-border p-1.5 text-xs font-sans select-none outline-hidden animate-fade-in"
      >
        <div className="px-2 pt-0.5 pb-1.5 mb-1 text-2xs font-bold font-mono text-muted-foreground border-b border-border/60 truncate" title={title}>
          {title}
        </div>
        {entries.map((entry, i) =>
          'section' in entry ? (
            <div key={`s${i}`} className="px-2.5 pt-2 pb-1 mt-1 border-t border-border/60 text-2xs font-semibold text-muted-foreground">
              {entry.section}
            </div>
          ) : (
            <button
              key={`${entry.label}${i}`}
              type="button"
              role="menuitem"
              disabled={entry.disabled}
              title={entry.hint}
              onClick={() => {
                onClose();
                entry.onSelect();
              }}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left cursor-pointer transition-colors focus:outline-hidden disabled:opacity-50 disabled:cursor-not-allowed ${
                entry.tone === 'danger' ? 'text-danger hover:bg-danger/10 focus:bg-danger/10' : 'text-foreground hover:bg-accent focus:bg-accent'
              }`}
            >
              <entry.icon className={`w-3.5 h-3.5 shrink-0 ${entry.tone === 'danger' ? '' : 'text-muted-foreground'}`} />
              <span className="truncate">{entry.label}</span>
            </button>
          )
        )}
      </div>
    </>,
    document.body
  );
};
