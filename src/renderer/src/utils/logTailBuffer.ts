import type { LogChunkEvent, RealtimeLogSource } from '../../../shared/types';

export const MAX_BUFFERED_LINES = 5000;
const ROTATED_NOTICE = '--- [ARQUIVO ROTACIONADO OU TRUNCADO] ---';

/** Junta as linhas novas e guarda só as últimas `max`. */
export function appendCapped(current: string[], incoming: string[], max: number = MAX_BUFFERED_LINES): string[] {
  if (incoming.length === 0) return current;
  const next = current.concat(incoming);
  return next.length > max ? next.slice(next.length - max) : next;
}

/** Aplica um evento do arquivo ao que está na tela: rotação recomeça a lista, o resto acrescenta. */
export function applyChunk(current: string[], chunk: Pick<LogChunkEvent, 'lines' | 'truncatedOrRotated'>): string[] {
  return chunk.truncatedOrRotated ? [ROTATED_NOTICE] : appendCapped(current, chunk.lines);
}

/** Em pausa nada do que a pessoa lê pode sumir: a rotação vira uma linha de aviso na fila. */
export function queueChunk(pending: string[], chunk: Pick<LogChunkEvent, 'lines' | 'truncatedOrRotated'>): string[] {
  return appendCapped(pending, chunk.truncatedOrRotated ? [ROTATED_NOTICE] : chunk.lines);
}

/** Arquivo aberto ao recarregar a lista: mantém o atual se ele ainda existe; senão o salvo; senão o primeiro. */
export function resolveActiveSourceId(sources: RealtimeLogSource[], currentId: string, savedId?: string): string {
  const exists = (id?: string) => Boolean(id) && sources.some((source) => source.id === id);
  if (exists(currentId)) return currentId;
  if (savedId && exists(savedId)) return savedId;
  return sources[0]?.id ?? '';
}
