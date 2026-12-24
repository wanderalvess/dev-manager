import React from 'react';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { getAppPage, type AppPageId } from '../../../utils/appPages';
import { helpModuleCardId } from '../../../utils/helpOverviewModules';

export interface ModuleCardProps {
  onNavigate?: (tab: string) => void;
}

interface CardFrameProps {
  /** Âncora do cartão (`helpModuleCardId`), para a busca e a visão geral rolarem até ele. */
  id?: string;
  icon: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  shortcut?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** Moldura comum dos cartões do guia: cabeçalho, corpo textual e rodapé. */
export const CardFrame: React.FC<CardFrameProps> = ({ id, icon, title, subtitle, shortcut, children, footer }) => (
  <section id={id} className="cockpit-panel rounded-[14px] p-5 border border-border space-y-3.5 shadow-xs flex flex-col justify-between">
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 pb-2 border-b border-border">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">{icon}</div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            {subtitle && <span className="block text-xs text-muted-foreground">{subtitle}</span>}
          </div>
        </div>
        {shortcut && (
          <kbd className="px-2 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold shrink-0">
            {shortcut}
          </kbd>
        )}
      </div>

      <div className="text-xs text-muted-foreground space-y-2.5 leading-relaxed">{children}</div>
    </div>
    {footer}
  </section>
);

interface ModuleCardShellProps extends ModuleCardProps {
  /** Tela que o cartão explica: nome, ícone, descrição e atalho vêm de `utils/appPages`. */
  page: AppPageId;
  children: React.ReactNode;
}

/** Cartão de uma tela do menu, com o botão que a abre. */
export const ModuleCardShell: React.FC<ModuleCardShellProps> = ({ page, onNavigate, children }) => {
  const { label, icon: Icon, description, shortcut } = getAppPage(page);
  return (
    <CardFrame
      id={helpModuleCardId(page)}
      icon={<Icon className="w-4 h-4" />}
      title={label}
      subtitle={description}
      shortcut={shortcut}
      footer={
        onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate(page)}
            className="mt-3 w-full py-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Abrir {label}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )
      }
    >
      {children}
    </CardFrame>
  );
};

interface ModuleBulletsProps {
  intro?: React.ReactNode;
  children: React.ReactNode;
}

/** Parágrafo introdutório seguido da lista de recursos. */
export const ModuleBullets: React.FC<ModuleBulletsProps> = ({ intro, children }) => (
  <>
    {intro && <p>{intro}</p>}
    <ul className="space-y-1.5 pl-1">
      {React.Children.map(children, (child) => (
        <li className="flex items-start gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
          {child}
        </li>
      ))}
    </ul>
  </>
);
