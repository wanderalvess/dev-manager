// Visual comum aos cartões da tela de início. Cada cartão é uma célula do painel (SplashStartPanel): quem desenha a
// borda, o canto arredondado e o fio entre as células é o painel, e por isso aqui não há borda nem sombra. Fundo sólido,
// sem backdrop-blur: desfocar o que está atrás de seis cartões custava caro e não aparecia. Só tokens do tema.
export const START_CARD =
  'relative bg-card p-4 sm:p-5 2xl:p-6 [@media(max-height:900px)]:p-3.5 flex flex-col gap-3 [@media(max-height:900px)]:gap-2 min-w-0 overflow-hidden';
export const START_EYEBROW = 'font-mono text-2xs font-bold tracking-[0.14em] text-muted-foreground uppercase';
/** Linha de lista dentro de um cartão (issue, ambiente) */
export const START_ROW = 'h-9 min-h-[2.25rem] px-3 rounded-lg bg-muted/40 hover:bg-muted/70 transition-colors flex items-center gap-2.5 min-w-0';
export const START_LINK = 'min-h-8 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer';

/** Abre um link do Jira no navegador (o renderer não navega para fora). */
export const openExternal = (url: string): void => {
  void window.electronAPI?.openExternal?.(url);
};
