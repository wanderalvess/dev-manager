import type { DatabaseConnectionConfig } from './types';
import { isReadOnlySql } from './sqlSplitUtils';

type ConnectionTarget = Pick<DatabaseConnectionConfig, 'id' | 'host' | 'port' | 'database'>;

/** Mesmo banco de destino: mesmo id, ou mesmo host, porta e banco (o usuário não importa). */
export function isSameConnectionTarget(a: ConnectionTarget, b: ConnectionTarget): boolean {
  if (a.id && b.id && a.id === b.id) return true;
  return !!a.host && a.host === b.host && Number(a.port) === Number(b.port) && (a.database ?? '') === (b.database ?? '');
}

/**
 * Conexão somente leitura: a própria, ou uma salva com o mesmo destino. Olhar as salvas impede que quem chama
 * escape da trava mandando a config inline sem a flag (REST, MCP, outra tela).
 */
export function isReadOnlyConnection(
  target: DatabaseConnectionConfig,
  saved: DatabaseConnectionConfig[] | undefined
): boolean {
  if (target.readOnly) return true;
  return (saved ?? []).some((c) => c.readOnly && isSameConnectionTarget(c, target));
}

/** Mensagem de recusa quando um comando que altera dados chega numa conexão somente leitura. */
export function readOnlyRefusalMessage(connectionName: string): string {
  return (
    `A conexão "${connectionName}" está marcada como somente leitura: o Hub só executa consultas (SELECT, WITH, EXPLAIN, SHOW, DESCRIBE) nela. ` +
    'Para alterar dados, desmarque "Somente leitura" na conexão, com autorização do responsável pelo banco.'
  );
}

/** Motivo para recusar o SQL na conexão, ou null quando pode rodar. */
export function readOnlyRefusal(
  target: DatabaseConnectionConfig,
  saved: DatabaseConnectionConfig[] | undefined,
  sql: string
): string | null {
  if (!isReadOnlyConnection(target, saved)) return null;
  if (isReadOnlySql(sql)) return null;
  // Cita a conexão salva que travou: quem mandou config inline reconhece o nome cadastrado, não o "custom".
  const lockedBy = target.readOnly ? target : (saved ?? []).find((c) => c.readOnly && isSameConnectionTarget(c, target));
  return readOnlyRefusalMessage(lockedBy?.name || target.name || target.host);
}
