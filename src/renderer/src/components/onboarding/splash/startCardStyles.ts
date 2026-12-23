// Visual comum às células do painel da tela de início: superfície do cartão, sem borda própria. Quem separa uma da outra
// é o fio do painel (SplashStartPanel). O destaque fica para o conteúdo (a issue, as torres dos ambientes).
// Só tokens do tema; a paleta do Nordic Frost claro e as cores dos medidores ficam em startHome.css.

/** Superfície sem direção definida, para a célula que se deita quando tem largura */
export const START_SURFACE =
  'relative bg-card px-6 py-5 [@media(max-height:800px)]:px-4 [@media(max-height:800px)]:py-3.5 flex gap-3.5 [@media(max-height:800px)]:gap-2.5 min-w-0 min-h-0 overflow-hidden';
export const START_CARD = `${START_SURFACE} flex-col`;
/** Título de uma célula */
export const START_TITLE = 'text-sm font-bold tracking-tight text-foreground';
/** Mini-cartão clicável de uma lista (issue, ambiente, sugestão) */
export const START_ROW = 'min-h-9 px-2.5 py-2 rounded-lg bg-muted/60 hover:bg-muted transition-colors flex items-center gap-2.5 min-w-0';
/** Bloco leve dentro de uma célula (KPI) */
export const START_TILE = 'rounded-xl bg-muted/60 min-w-0';
export const START_LINK = 'min-h-8 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer';

/** Abre um link do Jira no navegador (o renderer não navega para fora). */
export const openExternal = (url: string): void => {
  void window.electronAPI?.openExternal?.(url);
};
