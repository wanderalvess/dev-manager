import React from 'react';
import { PanelLeftClose, PanelLeftOpen, Plus, Search } from 'lucide-react';

const FOCUS = 'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';

/** Classe dos botões quadrados da faixa recolhida. */
export const RAIL_BUTTON = `w-9 h-9 shrink-0 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${FOCUS}`;

let focusCounterpart = false;

/** Recolher e expandir são botões diferentes: quem clica num some, e o foco do teclado passa para o que aparece. */
function handOverFocus(action: () => void): void {
  focusCounterpart = true;
  setTimeout(() => {
    focusCounterpart = false;
  }, 100);
  action();
}

function takeFocus(button: HTMLButtonElement | null): void {
  if (!button || !focusCounterpart) return;
  focusCounterpart = false;
  button.focus();
}

/** Botão de ícone do topo de uma lista lateral. */
export const SideListAction: React.FC<{ label: string; title?: string; icon: React.ReactNode; onClick: () => void; expanded?: boolean; buttonRef?: React.Ref<HTMLButtonElement> }> = ({
  label, title, icon, onClick, expanded, buttonRef
}) => (
  <button
    ref={buttonRef}
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-expanded={expanded}
    title={title ?? label}
    className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer [&_svg]:w-4 [&_svg]:h-4 ${FOCUS}`}
  >
    {icon}
  </button>
);

/** Recolhe a lista (ou o menu): mesmo ícone e mesmo canto em todo o Hub. */
export const SideListCollapseButton: React.FC<{ onClick: () => void; label?: string }> = ({ onClick, label = 'Recolher lista' }) => (
  <SideListAction label={label} icon={<PanelLeftClose />} onClick={() => handOverFocus(onClick)} expanded buttonRef={takeFocus} />
);

/** Reabre a lista (ou o menu) recolhida: fica no topo da faixa, onde estava o botão de recolher. */
export const SideListExpandButton: React.FC<{ onClick: () => void; label?: string }> = ({ onClick, label = 'Expandir lista' }) => (
  <button
    ref={takeFocus}
    type="button"
    onClick={() => handOverFocus(onClick)}
    aria-label={label}
    aria-expanded={false}
    title={label}
    className={`${RAIL_BUTTON} text-muted-foreground hover:text-foreground hover:bg-muted`}
  >
    <PanelLeftOpen className="w-4 h-4" />
  </button>
);

interface SideListHeaderProps {
  title: string;
  /** Botão "Nova" da lista; ausente onde não se cria nada. `label` é o nome completo, para leitor de tela e dica. */
  onNew?: { label: string; onClick: () => void; tourId?: string };
  /** Ações secundárias, só ícone (`SideListAction`). */
  actions?: React.ReactNode;
  onCollapse?: () => void;
}

/**
 * Topo das listas laterais (Servidores, Banco de Dados, API Studio, Git): título, ações, "Nova" e, sempre no canto
 * direito, recolher. Lista nova usa este topo em vez de desenhar o seu.
 */
export const SideListHeader: React.FC<SideListHeaderProps> = ({ title, onNew, actions, onCollapse }) => (
  <div className="h-12 shrink-0 pl-3 pr-2 border-b border-border flex items-center gap-0.5">
    <h2 className="mr-auto min-w-0 truncate font-sans text-sm font-bold text-foreground">{title}</h2>
    {actions}
    {onNew && (
      <button
        type="button"
        data-tour={onNew.tourId}
        onClick={onNew.onClick}
        aria-label={onNew.label}
        title={onNew.label}
        className={`h-7 px-2 shrink-0 flex items-center gap-1 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold transition-colors cursor-pointer ${FOCUS}`}
      >
        <Plus className="w-3.5 h-3.5" /> Nova
      </button>
    )}
    {onCollapse && <SideListCollapseButton onClick={onCollapse} />}
  </div>
);

/** Campo de busca das listas laterais. */
export const SideListSearch: React.FC<{ value: string; onChange: (value: string) => void; placeholder: string; label?: string }> = ({
  value, onChange, placeholder, label
}) => (
  <div className="relative">
    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={label ?? placeholder}
      className="w-full h-8 pl-8 pr-2.5 bg-background border border-input rounded-lg text-xs text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
    />
  </div>
);

interface SideListRailProps {
  label: string;
  onExpand: () => void;
  onNew?: { label: string; onClick: () => void };
  /** Outras ações do topo, com `RAIL_BUTTON`. */
  actions?: React.ReactNode;
  /** Item aberto, escrito na vertical, para saber onde se está com a lista recolhida. */
  current?: string;
  className?: string;
  children?: React.ReactNode;
}

/** Lista lateral recolhida: faixa de 60px com expandir no topo, criar logo abaixo e o conteúdo de cada tela. */
export const SideListRail: React.FC<SideListRailProps> = ({ label, onExpand, onNew, actions, current, className = '', children }) => (
  <aside className={`w-[60px] shrink-0 min-h-0 flex flex-col items-center bg-card border-r border-border ${className}`} aria-label={label}>
    <div className="h-12 shrink-0 w-full flex items-center justify-center border-b border-border">
      <SideListExpandButton onClick={onExpand} />
    </div>
    {(onNew || actions) && (
      <div className="w-full py-2 shrink-0 flex flex-col items-center gap-1 border-b border-border">
        {onNew && (
          <button type="button" onClick={onNew.onClick} aria-label={onNew.label} title={onNew.label} className={`${RAIL_BUTTON} bg-primary text-primary-foreground hover:bg-primary/90`}>
            <Plus className="w-4 h-4" />
          </button>
        )}
        {actions}
      </div>
    )}
    {current && (
      <span title={current} className="mt-3 max-h-64 truncate text-xs font-medium text-muted-foreground [writing-mode:vertical-rl] rotate-180">
        {current}
      </span>
    )}
    {children}
  </aside>
);
