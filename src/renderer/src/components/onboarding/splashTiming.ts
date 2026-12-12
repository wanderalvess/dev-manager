export interface SplashTiming {
  /** Espera antes de a barra de progresso começar a encher (o logo e o nome se montam nesse intervalo) */
  bootStartMs: number;
  /** Intervalo entre uma área do Hub e a seguinte na barra de progresso */
  lineMs: number;
  /** Pausa com tudo pronto antes de a cena sair, para a abertura não terminar num corte */
  holdMs: number;
}

// Primeira vez: abertura completa, é a primeira impressão do app (~3,9 s).
const NEW_USER_TIMING: SplashTiming = { bootStartMs: 1500, lineMs: 320, holdMs: 500 };
// Quem já usa o app abre o Hub todo dia: a mesma cena, mais enxuta (~2,7 s). Não dá para encurtar muito mais sem cortar
// o brilho do logo, que termina em 2,2 s.
const RETURNING_TIMING: SplashTiming = { bootStartMs: 1150, lineMs: 180, holdMs: 450 };

/** Quanto a saída da abertura leva (a cena some com a câmera avançando); igual ao `splash-exit` do index.css. */
export const SPLASH_EXIT_MS = 500;

/**
 * Quanto a abertura espera antes do progresso, entre as áreas e com tudo pronto. Depois dela, quem já usa o app fica na
 * tela de início (PC, semana, ambientes, clima e novidades) até clicar em Entrar ou apertar Enter: nada fecha sozinho.
 */
export const getSplashTiming = (isNewUser: boolean): SplashTiming => (isNewUser ? NEW_USER_TIMING : RETURNING_TIMING);

/** Duração total da abertura para `itemCount` áreas, sem contar a saída. */
export const splashDurationMs = (timing: SplashTiming, itemCount: number): number =>
  timing.bootStartMs + itemCount * timing.lineMs + timing.holdMs;
