/** Lógica pura do envio das métricas (issue #14): espera entre tentativas e quando é hora de enviar. */

export interface UsageReportState {
  /** Último envio bem-sucedido ao Portal (ISO) e o dia local dele. */
  lastSentAt?: string;
  lastSentDay?: string;
  /** Falhas seguidas desde o último sucesso, e o último erro. */
  failures?: number;
  lastError?: string;
  lastErrorAt?: string;
  /** Só tenta de novo a partir daqui (backoff). */
  nextRetryAt?: string;
  /** Última gravação na pasta compartilhada. */
  sharedLastWriteAt?: string;
  sharedLastWriteDay?: string;
  sharedLastError?: string;
}

/** Espera depois da 1ª, 2ª, 3ª… falha seguida: 1 min, 5 min, 30 min, 2 h, depois 6 h. */
const BACKOFF_MINUTES = [1, 5, 30, 120, 360];

export function backoffMs(failures: number): number {
  const i = Math.min(Math.max(failures, 1), BACKOFF_MINUTES.length) - 1;
  return BACKOFF_MINUTES[i] * 60_000;
}

/** Mensagem curta e sem segredo para guardar e mostrar: nunca carrega a chave nem o corpo enviado. */
export function safeErrorMessage(err: unknown, secrets: string[] = []): string {
  let msg = err instanceof Error ? err.message : String(err);
  for (const secret of secrets) if (secret) msg = msg.split(secret).join('***');
  return msg.slice(0, 200);
}

/** O Portal já recebeu hoje e não há tentativa pendente? Então não há o que enviar agora. */
export function isPortalSendDue(state: UsageReportState, today: string, now: Date): boolean {
  if (state.failures && state.failures > 0) {
    const retryAt = state.nextRetryAt ? Date.parse(state.nextRetryAt) : 0;
    return !Number.isFinite(retryAt) || now.getTime() >= retryAt;
  }
  return state.lastSentDay !== today;
}

export function isSharedWriteDue(state: UsageReportState, today: string): boolean {
  return state.sharedLastWriteDay !== today;
}

/** Dias do relatório que ainda não estavam cobertos pelo último envio (o de hoje conta sempre que mudar). */
export function countPendingDays(reportDays: readonly string[], lastSentDay: string | undefined): number {
  return reportDays.filter((d) => !lastSentDay || d > lastSentDay).length;
}
