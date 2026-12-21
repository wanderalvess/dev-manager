import type { DatabaseConnectionConfig } from '../../../shared/types';
import { DEFAULT_PORTS } from './dbPageTypes';

/** Rascunho de uma conexão nova (modal de conexão, na tela Banco de Dados e em Configurações). */
export const NEW_CONNECTION_DRAFT: Partial<DatabaseConnectionConfig> = {
  type: 'oracle',
  name: 'Oracle Local',
  host: 'localhost',
  port: 1521,
  database: 'XEPDB1',
  user: 'system',
  password: '',
  oracleMode: 'serviceName',
  oracleThickMode: false,
  oracleClientPath: ''
};

/** Conexão completa a partir do formulário, para testar (sem validar nada, nem gravar). */
export function connectionForTest(draft: Partial<DatabaseConnectionConfig>): DatabaseConnectionConfig {
  const type = draft.type || 'oracle';
  return {
    id: draft.id || 'temp',
    name: draft.name || 'Nova Conexão',
    type,
    host: draft.host || 'localhost',
    port: Number(draft.port) || DEFAULT_PORTS[type],
    database: draft.database || '',
    user: draft.user || '',
    password: draft.password || '',
    oracleMode: draft.oracleMode || 'serviceName',
    oracleClientPath: draft.oracleClientPath,
    oracleThickMode: draft.oracleThickMode,
    ssl: draft.ssl,
    isProduction: draft.isProduction,
    readOnly: draft.readOnly
  };
}

/** Conexão pronta para gravar, ou null quando faltam nome, host ou usuário. */
export function connectionToSave(draft: Partial<DatabaseConnectionConfig>): DatabaseConnectionConfig | null {
  if (!draft.name || !draft.host || !draft.user) return null;
  const type = draft.type || 'oracle';
  return {
    id: draft.id || `conn_${Date.now()}`,
    name: draft.name.trim(),
    type,
    host: draft.host.trim(),
    port: Number(draft.port) || DEFAULT_PORTS[type],
    database: (draft.database || '').trim(),
    user: draft.user.trim(),
    password: draft.password || '',
    hasPassword: draft.password ? true : draft.hasPassword,
    oracleMode: draft.oracleMode || 'serviceName',
    oracleClientPath: draft.oracleClientPath?.trim() || undefined,
    oracleThickMode: draft.oracleThickMode,
    ssl: draft.ssl,
    isDefault: draft.isDefault || false,
    isProduction: draft.isProduction || false,
    readOnly: draft.readOnly || false
  };
}

/** Troca a conexão de mesmo id ou acrescenta no fim; a padrão é sempre uma só. */
export function upsertConnection(list: DatabaseConnectionConfig[], config: DatabaseConnectionConfig): DatabaseConnectionConfig[] {
  let updated = list.some((c) => c.id === config.id) ? list.map((c) => (c.id === config.id ? config : c)) : [...list, config];
  if (config.isDefault) updated = updated.map((c) => ({ ...c, isDefault: c.id === config.id }));
  return updated;
}
