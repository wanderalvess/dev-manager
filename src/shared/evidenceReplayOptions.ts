/** Ajustes da gravação e da reexecução de cliques (roteiro), guardados no navegador do Hub. */
export interface EvidenceReplayOptions {
  /** Contagem antes de começar, depois de minimizar o Hub (ms). */
  countdownMs: number;
  /** Pausa extra depois de cada ação (ms). */
  actionDelayMs: number;
  /** Pausa antes de cada clique, com o cursor já na posição (ms). */
  preClickDelayMs: number;
  /** Espera antes do print de cada passo (ms). */
  settleMs: number;
  /** Quanto tempo aguardar a janela do programa aparecer antes do clique (ms). */
  windowTimeoutMs: number;
  /** Traz a janela para a frente antes de clicar. */
  focusWindow: boolean;
  /** Tentativas extras quando uma ação falha. */
  retries: number;
  /** Intervalo entre tentativas (ms). */
  retryDelayMs: number;
  /** Multiplica as esperas gravadas (1 = tempo real; 2 = duas vezes mais lento). */
  speedFactor: number;
  /** Falha em um passo não interrompe: registra o erro e segue para o próximo. */
  continueOnError: boolean;
  /** Na gravação: insere uma espera com o tempo real entre um clique e outro. */
  recordDelays: boolean;
  /** Limite da espera gravada entre cliques (ms). */
  maxRecordedDelayMs: number;
}

export const DEFAULT_REPLAY_OPTIONS: EvidenceReplayOptions = {
  countdownMs: 3000,
  actionDelayMs: 300,
  preClickDelayMs: 150,
  settleMs: 1000,
  windowTimeoutMs: 15000,
  focusWindow: true,
  retries: 2,
  retryDelayMs: 1500,
  speedFactor: 1,
  continueOnError: false,
  recordDelays: true,
  maxRecordedDelayMs: 15000
};

const num = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

export function sanitizeReplayOptions(raw: unknown): EvidenceReplayOptions {
  const o = (raw ?? {}) as Partial<EvidenceReplayOptions>;
  const d = DEFAULT_REPLAY_OPTIONS;
  return {
    countdownMs: num(o.countdownMs, 0, 30000, d.countdownMs),
    actionDelayMs: num(o.actionDelayMs, 0, 10000, d.actionDelayMs),
    preClickDelayMs: num(o.preClickDelayMs, 0, 5000, d.preClickDelayMs),
    settleMs: num(o.settleMs, 0, 30000, d.settleMs),
    windowTimeoutMs: num(o.windowTimeoutMs, 0, 120000, d.windowTimeoutMs),
    focusWindow: typeof o.focusWindow === 'boolean' ? o.focusWindow : d.focusWindow,
    retries: Math.round(num(o.retries, 0, 10, d.retries)),
    retryDelayMs: num(o.retryDelayMs, 0, 30000, d.retryDelayMs),
    speedFactor: num(o.speedFactor, 0.25, 5, d.speedFactor),
    continueOnError: typeof o.continueOnError === 'boolean' ? o.continueOnError : d.continueOnError,
    recordDelays: typeof o.recordDelays === 'boolean' ? o.recordDelays : d.recordDelays,
    maxRecordedDelayMs: num(o.maxRecordedDelayMs, 0, 30000, d.maxRecordedDelayMs)
  };
}
