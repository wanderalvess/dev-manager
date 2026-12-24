/** Classes compartilhadas pelos componentes do documento de Spike (mesmo padrão visual da tela de Evidências). */
const FOCUS = 'focus:outline-hidden focus:ring-2 focus:ring-ring';
export const BTN = `h-9 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;
export const BTN_SM = `h-8 px-2.5 border border-border rounded-[10px] bg-card hover:bg-muted text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;
export const BTN_PRIMARY = `h-9 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;
export const INPUT = `h-9 w-full px-3 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground ${FOCUS}`;
export const TEXTAREA = `w-full px-3 py-2 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground resize-y ${FOCUS}`;
export const CARD = 'border border-border rounded-[14px] bg-card shadow-xs';
export const LABEL = 'text-2xs font-semibold uppercase tracking-wide text-muted-foreground';
export const ICON_BTN = `p-1.5 rounded-[8px] text-muted-foreground hover:text-danger hover:bg-muted cursor-pointer ${FOCUS}`;

export const newId = (): string => crypto.randomUUID();
