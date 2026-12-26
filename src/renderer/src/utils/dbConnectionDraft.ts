import type { DatabaseConnectionConfig, SshTunnelConfig } from '../../../shared/types';
import { queryTimeoutSeconds } from '../../../shared/dbQueryTimeout';
import { DEFAULT_PORTS } from './dbPageTypes';

const SUGGESTED_NAMES: Record<DatabaseConnectionConfig['type'], string> = {
  oracle: 'Oracle Local',
  mysql: 'MySQL Local',
  postgres: 'PostgreSQL Local'
};

/** Rascunho de uma conexão nova (modal de conexão, na tela Banco de Dados e em Configurações). */
export const NEW_CONNECTION_DRAFT: Partial<DatabaseConnectionConfig> = {
  type: 'oracle',
  name: SUGGESTED_NAMES.oracle,
  host: 'localhost',
  port: 1521,
  database: 'XEPDB1',
  user: 'system',
  password: '',
  oracleMode: 'serviceName',
  oracleThickMode: false,
  oracleClientPath: ''
};

/** Troca o tipo e a porta. O nome só acompanha enquanto for o sugerido, para "Oracle Local" não virar um PostgreSQL. */
export function withDraftType(draft: Partial<DatabaseConnectionConfig>, type: DatabaseConnectionConfig['type']): Partial<DatabaseConnectionConfig> {
  const suggested = !draft.name || Object.values(SUGGESTED_NAMES).includes(draft.name);
  return { ...draft, type, port: DEFAULT_PORTS[type], name: suggested ? SUGGESTED_NAMES[type] : draft.name };
}

/** Túnel desligado sem nada preenchido não é gravado; desligado com dados fica guardado para religar. */
function cleanSsh(ssh: SshTunnelConfig | undefined): SshTunnelConfig | undefined {
  if (!ssh || (!ssh.enabled && !ssh.host.trim())) return undefined;
  return { ...ssh, host: ssh.host.trim(), user: ssh.user.trim(), keyPath: ssh.keyPath?.trim() || undefined };
}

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
    ssh: cleanSsh(draft.ssh),
    queryTimeoutSeconds: draft.queryTimeoutSeconds,
    isProduction: draft.isProduction,
    readOnly: draft.readOnly
  };
}

/** Conexão pronta para gravar, ou null quando faltam nome, host ou usuário. */
export function connectionToSave(draft: Partial<DatabaseConnectionConfig>): DatabaseConnectionConfig | null {
  if (!draft.name?.trim() || !draft.host?.trim() || !draft.user?.trim()) return null;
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
    copyPasswordFromId: draft.copyPasswordFromId,
    oracleMode: draft.oracleMode || 'serviceName',
    oracleClientPath: draft.oracleClientPath?.trim() || undefined,
    oracleThickMode: draft.oracleThickMode,
    ssl: draft.ssl,
    ssh: cleanSsh(draft.ssh),
    queryTimeoutSeconds: draft.queryTimeoutSeconds ? queryTimeoutSeconds(draft) : undefined,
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

/** Nome livre para a cópia: "X (cópia)", "X (cópia 2)"... */
export function copyName(name: string, existing: DatabaseConnectionConfig[]): string {
  const taken = new Set(existing.map((c) => c.name.toLowerCase()));
  const base = `${name} (cópia`;
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? `${base})` : `${base} ${n})`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

/**
 * Rascunho de uma conexão duplicada: tudo igual, menos id, nome e "padrão". A senha da original vem junto quando o
 * Hub a tem; se não tiver (versão web), o Hub copia a salva ao gravar, desde que host e porta continuem os mesmos.
 */
export function duplicateDraft(conn: DatabaseConnectionConfig, existing: DatabaseConnectionConfig[]): Partial<DatabaseConnectionConfig> {
  return { ...conn, id: undefined, name: copyName(conn.name, existing), isDefault: false, copyPasswordFromId: conn.id };
}
