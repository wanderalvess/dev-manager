import type { DatabaseConnectionConfig } from '../../../shared/types';
import { connectionSignature } from './databaseSchemaCache';
import { indexRelations, type RelationIndex } from './tableRelations';

interface RelationsEntry {
  signature: string;
  index: RelationIndex | null;
  error: string | null;
}

/**
 * Chaves do schema por conexão, lidas uma vez e divididas entre as abas. A falha também fica guardada: sem isso, cada
 * consulta repetiria uma leitura de catálogo que o usuário do banco não tem permissão para fazer.
 */
const entries = new Map<string, RelationsEntry>();
const inFlight = new Map<string, Promise<void>>();

export function readRelations(connection: DatabaseConnectionConfig): RelationsEntry | null {
  const entry = entries.get(connection.id);
  return entry?.signature === connectionSignature(connection) ? entry : null;
}

export function loadRelations(connection: DatabaseConnectionConfig): Promise<void> {
  const signature = connectionSignature(connection);
  const running = inFlight.get(signature);
  if (running) return running;
  const read = window.electronAPI?.getDbSchemaRelations;
  if (!read) return Promise.resolve();
  const task = read(connection)
    .then((raw) => {
      entries.set(connection.id, { signature, index: raw.success ? indexRelations(raw) : null, error: raw.success ? null : raw.error || 'Falha ao ler as chaves do banco.' });
    })
    .catch((err) => {
      entries.set(connection.id, { signature, index: null, error: err instanceof Error ? err.message : String(err) });
    })
    .finally(() => inFlight.delete(signature));
  inFlight.set(signature, task);
  return task;
}

/** Uma tabela foi criada ou alterada: a próxima consulta lê as chaves de novo. */
export const dropRelations = (connectionId: string): void => {
  entries.delete(connectionId);
};
