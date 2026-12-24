/**
 * Repete `check` a cada `seconds`, pulando a vez com a janela escondida. `checkNow` faz uma checagem na hora, para quem
 * volta à tela não ver um resultado velho. Devolve como parar.
 */
export function startMonitorLoop(check: () => unknown, seconds: number, options: { checkNow?: boolean; isHidden: () => boolean }): () => void {
  if (options.checkNow) void check();
  const timer = setInterval(() => {
    if (!options.isHidden()) void check();
  }, seconds * 1000);
  return () => clearInterval(timer);
}
