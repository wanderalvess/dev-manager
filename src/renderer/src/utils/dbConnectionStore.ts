import type { AppSettings, DatabaseConnectionConfig } from '../../../shared/types';
import { upsertConnection } from './dbConnectionDraft';

export interface ConnectionSettingsApi {
  getSettings: () => Promise<AppSettings>;
  saveSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
}

/**
 * Relê a lista antes de gravar (outra tela ou o MCP podem tê-la mudado) e devolve o que ficou gravado de fato.
 * Lança se a gravação falhar: quem chama só atualiza a tela depois.
 */
async function rewrite(api: ConnectionSettingsApi, change: (list: DatabaseConnectionConfig[]) => DatabaseConnectionConfig[]): Promise<DatabaseConnectionConfig[]> {
  const current = (await api.getSettings()).databaseConnections ?? [];
  return (await api.saveSettings({ databaseConnections: change(current) })).databaseConnections ?? [];
}

export const storeConnection = (api: ConnectionSettingsApi, config: DatabaseConnectionConfig) => rewrite(api, (list) => upsertConnection(list, config));

export const removeConnection = (api: ConnectionSettingsApi, id: string) => rewrite(api, (list) => list.filter((c) => c.id !== id));
