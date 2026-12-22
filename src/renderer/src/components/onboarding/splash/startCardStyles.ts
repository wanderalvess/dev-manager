// Visual comum aos cartões da tela de início (Bento Grid): cada cartão é independente, com borda, canto e sombra próprios.
// Só tokens do tema; a paleta do Nordic Frost claro e as cores dos medidores ficam em startHome.css.
export const START_CARD =
  'relative rounded-2xl border border-border/70 bg-card/85 backdrop-blur-md shadow-[var(--start-shadow)] p-4 [@media(max-height:800px)]:p-3.5 flex flex-col gap-3 [@media(max-height:800px)]:gap-2 min-w-0 min-h-0 overflow-hidden';
export const START_EYEBROW = 'text-2xs font-semibold tracking-wider text-muted-foreground uppercase';
/** Mini-cartão clicável de uma lista (issue, ambiente, sugestão) */
export const START_ROW =
  'min-h-9 px-2.5 py-2 rounded-xl border border-border/50 bg-muted/50 hover:bg-muted transition-colors flex items-center gap-2.5 min-w-0';
/** Bloco leve dentro de um cartão (KPI, previsão do tempo) */
export const START_TILE = 'rounded-xl bg-muted/50 min-w-0';
export const START_LINK = 'min-h-8 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer';

/** Abre um link do Jira no navegador (o renderer não navega para fora). */
export const openExternal = (url: string): void => {
  void window.electronAPI?.openExternal?.(url);
};
