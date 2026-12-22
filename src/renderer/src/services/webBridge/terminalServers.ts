import type {
  RdpSession,
  RdpSessionResult,
  TerminalServer,
  TerminalServerActionResult,
  TerminalServerImportResult,
  TerminalServerSaveResult,
  TerminalServersState
} from '../../../../shared/types';
import type { ElectronAPI } from '../../../../preload/index';
import type { BridgeDeps } from './core';

const desktopOnly = () => Promise.reject(new Error('A sessão embutida em aba só existe no app desktop (Windows).'));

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
      apiFetch(`/api/terminal-servers/servers/${encodeURIComponent(id)}/connect`, json('POST')),
    // Sessão embutida em aba: o navegador não hospeda a janela do Windows; a tela usa o mstsc (connectTerminalServer)
    rdpSessionsSupported: async (): Promise<boolean> => false,
    rdpListSessions: async (): Promise<RdpSession[]> => [],
    rdpOpenSession: desktopOnly as () => Promise<RdpSessionResult>,
    rdpLayoutSessions: async (): Promise<void> => undefined,
    rdpReconnectSession: desktopOnly as () => Promise<RdpSessionResult>,
    rdpDisconnectSession: desktopOnly as () => Promise<RdpSessionResult>,
    rdpCloseSession: async (): Promise<RdpSessionResult> => ({ success: true }),
    rdpFocusSession: async (): Promise<void> => undefined,
    rdpSetFullScreen: async (): Promise<void> => undefined,
    rdpOpenQuickSession: desktopOnly as () => Promise<RdpSessionResult>,
    rdpSaveQuickSession: desktopOnly as () => Promise<TerminalServerSaveResult>,
    importTerminalServerFile: async (): Promise<TerminalServerImportResult> => ({ success: false, error: 'Importar .rdp só existe no app desktop.' }),
    exportTerminalServerFile: async (): Promise<TerminalServerActionResult> => ({ success: false, error: 'Exportar .rdp só existe no app desktop.' }),
    onRdpSessionEvent: () => () => undefined
  } satisfies Partial<ElectronAPI>;
}
