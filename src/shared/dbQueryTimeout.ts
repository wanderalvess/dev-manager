import type { DatabaseConnectionConfig } from './types';

export const DEFAULT_QUERY_TIMEOUT_SECONDS = 60;
export const MIN_QUERY_TIMEOUT_SECONDS = 10;
/** Meia hora. Sem teto, uma queda de rede seguraria para sempre a conexão que as telas dividem. */
export const MAX_QUERY_TIMEOUT_SECONDS = 1800;

type WithTimeout = Pick<DatabaseConnectionConfig, 'queryTimeoutSeconds'>;

/** Limite da conexão, já dentro da faixa: o config.json pode ter sido editado à mão ou vindo de outra versão. */
export function queryTimeoutSeconds(config: WithTimeout): number {
  const value = Number(config.queryTimeoutSeconds);
  if (!Number.isFinite(value) || value <= 0) return DEFAULT_QUERY_TIMEOUT_SECONDS;
  return Math.min(MAX_QUERY_TIMEOUT_SECONDS, Math.max(MIN_QUERY_TIMEOUT_SECONDS, Math.round(value)));
}

export function queryTimeoutMs(config: WithTimeout): number {
  return queryTimeoutSeconds(config) * 1000;
}

/** 60 → "60 segundos"; 300 → "5 minutos". */
export function describeSeconds(seconds: number): string {
  return seconds >= 120 && seconds % 60 === 0 ? `${seconds / 60} minutos` : `${seconds} segundos`;
}
