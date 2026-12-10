export interface SplashTiming {
  /** Espera antes da primeira linha do boot (o logo e o nome se montam nesse intervalo) */
  bootStartMs: number;
  /** Intervalo entre as linhas do boot */
  lineMs: number;
  /** Pausa com tudo pronto antes de trocar de tela, para a abertura não terminar num corte */
  holdMs: number;
}

// Primeira vez: abertura completa, é a primeira impressão do app.
const NEW_USER_TIMING: SplashTiming = { bootStartMs: 1500, lineMs: 380, holdMs: 500 };
// Quem já usa o app abre o Hub todo dia: a mesma abertura, mais enxuta (~3,1 s em vez de ~4,3 s). Com ~2 s o brilho do
// logo (termina em 2,25 s) era cortado e a tela trocava ~0,3 s depois de o nome terminar de entrar: parecia um piscar.
const RETURNING_TIMING: SplashTiming = { bootStartMs: 1100, lineMs: 250, holdMs: 500 };

/**
 * Quanto a abertura espera antes do boot, entre as linhas do boot e com tudo pronto. Depois do boot, quem já usa o app
 * fica na tela de início (PC, semana, ambientes, clima e novidades) até clicar em Entrar ou apertar Enter: nada fecha
 * sozinho.
 */
export const getSplashTiming = (isNewUser: boolean): SplashTiming => (isNewUser ? NEW_USER_TIMING : RETURNING_TIMING);

/** Duração total da abertura para `itemCount` linhas de boot. */
export const splashDurationMs = (timing: SplashTiming, itemCount: number): number =>
  timing.bootStartMs + itemCount * timing.lineMs + timing.holdMs;
