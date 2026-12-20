import type {
  TerminalServer,
  TerminalServerActionResult,
  TerminalServerSaveResult,
  TerminalServersState
} from '../../../../shared/types';
import type { ElectronAPI } from '../../../../preload/index';
import type { BridgeDeps } from './core';

const json = (method: string, body?: unknown) => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

/** Adaptador web (REST) dos canais: Servidores de Terminal Server (RDP). */
export function createTerminalServersApi({ apiFetch }: BridgeDeps) {
  return {
    getTerminalServers: async (): Promise<TerminalServersState> => apiFetch('/api/terminal-servers'),
    saveTerminalServer: async (server: Partial<TerminalServer>): Promise<TerminalServerSaveResult> =>
      apiFetch('/api/terminal-servers/servers', json('POST', server)),
    deleteTerminalServer: async (id: string): Promise<TerminalServerSaveResult> =>
      apiFetch(`/api/terminal-servers/servers/${encodeURIComponent(id)}`, json('DELETE')),
    saveTerminalServerGroup: async (group: { id?: string; name: string }): Promise<TerminalServerSaveResult> =>
      apiFetch('/api/terminal-servers/groups', json('POST', group)),
    deleteTerminalServerGroup: async (id: string): Promise<TerminalServerSaveResult> =>
      apiFetch(`/api/terminal-servers/groups/${encodeURIComponent(id)}`, json('DELETE')),
    connectTerminalServer: async (id: string): Promise<TerminalServerActionResult> =>
      apiFetch(`/api/terminal-servers/servers/${encodeURIComponent(id)}/connect`, json('POST'))
  } satisfies Partial<ElectronAPI>;
}
