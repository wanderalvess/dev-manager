export const INPUT = 'h-10 px-3 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
export const TEXTAREA = 'px-3 py-2 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full resize-y';
export const BTN_PRIMARY = 'h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const BTN_SECONDARY = 'h-10 px-4 rounded-[10px] border border-border bg-card hover:bg-muted text-foreground text-sm font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const CHIP = 'h-9 px-3 rounded-[10px] border text-sm font-medium cursor-pointer transition-colors';
export const LABEL = 'text-xs font-medium text-muted-foreground';
export const CARD = 'space-y-3 rounded-[14px] border border-border bg-card p-4';

/** Mensagem do erro sem o prefixo que o Electron acrescenta. */
export const errorText = (err: unknown): string => (err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err));
