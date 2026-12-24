import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../ui/LoadState';
import { SECTION_TITLE_CLASS } from '../ui/PageHeader';

const FOCUS = 'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';

/*
 * Grades das seções. Medem a coluna de conteúdo (container query), não a janela: os dois menus laterais tiram uns
 * 500px dela, e com breakpoint de janela os campos ficariam espremidos em 1024 de largura.
 */
export const SETTINGS_GRID_2 = 'grid grid-cols-1 @2xl:grid-cols-2 gap-x-5 gap-y-4';
export const SETTINGS_GRID_3 = 'grid grid-cols-1 @2xl:grid-cols-2 @4xl:grid-cols-3 gap-x-5 gap-y-4';
/** Cartões lado a lado só quando cada um fica com largura de leitura. */
export const SETTINGS_CARDS_2 = 'grid grid-cols-1 @4xl:grid-cols-2 gap-4';
export const SETTINGS_CARDS_3 = 'grid grid-cols-1 @4xl:grid-cols-3 gap-4';

interface SettingsCardProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Botões, etiquetas ou um switch, à direita do título. */
  actions?: React.ReactNode;
  id?: string;
  /** Atributo `data-tour`, quando o tour aponta para o cartão. */
  tourId?: string;
  className?: string;
  children?: React.ReactNode;
}

/** Cartão único das Configurações: título, frase curta e ações. Dentro dele não entra outra caixa; divida com linhas. */
export const SettingsCard: React.FC<SettingsCardProps> = ({ title, description, actions, id, tourId, className = '', children }) => (
  <section id={id} data-tour={tourId} className={`min-w-0 rounded-xl border border-border bg-card p-5 space-y-4 ${className}`}>
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1 basis-52">
        <h3 className={SECTION_TITLE_CLASS}>{title}</h3>
        {description && <p className="mt-0.5 max-w-3xl text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
    {children}
  </section>
);

interface SettingsFieldProps {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  /** Estado curto junto do rótulo (caminho encontrado, token salvo). */
  badge?: React.ReactNode;
  optional?: boolean;
  /** Id do bloco, para a busca rolar até o campo. */
  id?: string;
  className?: string;
  children: React.ReactNode;
}

/** Rótulo + controle + dica, o mesmo desenho para todo campo de Configurações. */
export const SettingsField: React.FC<SettingsFieldProps> = ({ label, htmlFor, hint, badge, optional, id, className = '', children }) => (
  <div id={id} className={`min-w-0 space-y-1.5 ${className}`}>
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] leading-5">
      <label htmlFor={htmlFor} className="font-semibold text-foreground">
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (opcional)</span>}
      </label>
      {badge}
    </div>
    {children}
    {hint && <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">{hint}</p>}
  </div>
);

const INPUT_BASE =
  'w-full h-9 rounded-lg border border-input bg-background px-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring disabled:opacity-60';

/** Caminho, endereço, porta, comando: mesma altura (h-9) e raio dos botões. */
export const SETTINGS_INPUT_CLASS = `${INPUT_BASE} font-mono`;
/** Nome ou texto comum. */
export const SETTINGS_TEXT_INPUT_CLASS = `${INPUT_BASE} font-sans`;
export const SETTINGS_SELECT_CLASS = `${INPUT_BASE} font-sans cursor-pointer`;
/** Texto de várias linhas: `min-h` em vez de `h-auto`, que perderia para o `h-9`. */
export const SETTINGS_TEXTAREA_CLASS =
  'block w-full min-h-20 rounded-lg border border-input bg-background px-3 py-2 font-mono text-[13px] text-foreground placeholder:text-muted-foreground resize-y focus:outline-hidden focus:ring-2 focus:ring-ring';

export const SETTINGS_BUTTON_CLASS = `${UI_BUTTON_CLASS} shrink-0 whitespace-nowrap ${FOCUS}`;
export const SETTINGS_PRIMARY_BUTTON_CLASS = `${UI_PRIMARY_BUTTON_CLASS} shrink-0 whitespace-nowrap ${FOCUS} focus-visible:ring-offset-2 focus-visible:ring-offset-card`;
export const SETTINGS_GHOST_BUTTON_CLASS = `h-9 px-3 rounded-lg text-[13px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;
/** Atalho no meio de um texto. */
export const SETTINGS_LINK_CLASS = `rounded-sm font-semibold text-primary hover:underline cursor-pointer ${FOCUS}`;

/** Lista vazia: diz o que fazer em vez de deixar um buraco no cartão. */
export const SettingsEmpty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">{children}</p>
);

const SUMMARY_CLASS = `list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none rounded-md ${FOCUS}`;

/** Campos que quase ninguém precisa: recolhidos por padrão, no pé do cartão. */
export const SettingsAdvanced: React.FC<{ summary: string; children: React.ReactNode; defaultOpen?: boolean }> = ({
  summary,
  children,
  defaultOpen
}) => {
  // `defaultOpen` costuma depender do valor dos campos de dentro: apagar o último não pode fechar o bloco em uso
  const [open, setOpen] = useState(Boolean(defaultOpen));
  if (defaultOpen && !open) setOpen(true);
  return (
    <details open={open} className="group border-t border-border pt-3">
      <summary className={`${SUMMARY_CLASS} flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground`}>
        <ChevronRight className="w-3.5 h-3.5 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true" />
        {summary}
      </summary>
      <div className="pt-4 space-y-4">{children}</div>
    </details>
  );
};

interface SettingsDisclosureProps {
  title: React.ReactNode;
  /** Para que serve, em uma frase: aparece mesmo recolhido. */
  description?: React.ReactNode;
  /** Resumo à direita ("2 de 4 configuradas"). */
  summary?: React.ReactNode;
  id?: string;
  children: React.ReactNode;
}

/** Cartão inteiro recolhido: relatórios e partes opcionais, que não competem com os ajustes do dia a dia. */
export const SettingsDisclosure: React.FC<SettingsDisclosureProps> = ({ title, description, summary, id, children }) => (
  <details id={id} className="group/card min-w-0 rounded-xl border border-border bg-card">
    <summary className={`${SUMMARY_CLASS} flex items-start gap-2.5 px-5 py-4`}>
      <ChevronRight className="mt-0.5 w-4 h-4 shrink-0 text-muted-foreground transition-transform group-open/card:rotate-90" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className={`block ${SECTION_TITLE_CLASS}`}>{title}</span>
        {description && <span className="mt-0.5 block max-w-3xl text-xs leading-relaxed text-muted-foreground">{description}</span>}
      </span>
      {summary && <span className="shrink-0 text-xs leading-5 text-muted-foreground">{summary}</span>}
    </summary>
    <div className="mx-5 space-y-5 border-t border-border pt-4 pb-5">{children}</div>
  </details>
);
