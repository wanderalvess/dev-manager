import type { DatabaseConnectionConfig } from '../../../shared/types';
import { stripLeadingComments } from '../../../shared/sqlStatementUtils';

export interface TablesEntry {
  /** Dados de acesso com que a lista foi buscada: mudou a senha ou o host, a lista deixa de valer. */
  signature: string;
  tables: string[];
  error: string | null;
}

/**
 * Listas de tabelas por conexão, guardadas enquanto o app está aberto (e não no estado da tela): voltar para o Banco não
 * abre conexão de novo e, principalmente, não repete uma senha errada até o banco bloquear o usuário.
 */
const entries = new Map<string, TablesEntry>();

/** Tudo o que muda QUAL banco ou usuário responde; nome e marcações de tela ficam de fora. */
export function connectionSignature(c: DatabaseConnectionConfig): string {
  return JSON.stringify([
    c.type, c.host, c.port, c.database, c.user, c.password ?? '', !!c.hasPassword, c.oracleMode ?? '', !!c.oracleThickMode,
    c.oracleClientPath ?? '', c.tnsAlias ?? '', !!c.ssl,
    c.ssh?.enabled ? [c.ssh.host, c.ssh.port, c.ssh.user, c.ssh.auth, c.ssh.keyPath, c.ssh.hostKey, c.ssh.password, c.ssh.passphrase] : null
  ]);
}

export const readTables = (connectionId: string): TablesEntry | undefined => entries.get(connectionId);

export function storeTables(connection: DatabaseConnectionConfig, tables: string[], error: string | null): TablesEntry {
  const entry = { signature: connectionSignature(connection), tables, error };
  entries.set(connection.id, entry);
  return entry;
}

/** Busca sozinha só uma vez por conexão e acesso; depois de uma falha, quem tenta de novo é a pessoa. */
export function shouldAutoLoadTables(connection: DatabaseConnectionConfig | null): boolean {
  return !!connection && entries.get(connection.id)?.signature !== connectionSignature(connection);
}

/** Comando que pode mudar a lista de tabelas ou as colunas. ALTER SESSION e afins, comuns no Oracle, não contam. */
export const changesSchema = (sql: string): boolean =>
  /^(CREATE|ALTER|DROP|RENAME)\b(?!\s+(SESSION|SYSTEM|USER|(UNIQUE\s+|BITMAP\s+)?INDEX)\b)/i.test(stripLeadingComments(sql.trim()));

export const clearTablesCache = (): void => entries.clear();
