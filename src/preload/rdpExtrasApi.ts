import { ipcRenderer } from 'electron';
import type {
  RdpBounds,
  RdpQuickConnectInput,
  RdpSessionResult,
  TerminalServerActionResult,
  TerminalServerImportResult,
  TerminalServerSaveResult
} from '../shared/types';

/** Servidores (RDP): conexão rápida e arquivos .rdp. Os diálogos de arquivo abrem no processo principal. */
export const rdpExtrasApi = {
  rdpOpenQuickSession: (input: RdpQuickConnectInput, area: RdpBounds | null): Promise<RdpSessionResult> => ipcRenderer.invoke('rdp:session-open-quick', input, area),
  rdpSaveQuickSession: (id: string): Promise<TerminalServerSaveResult> => ipcRenderer.invoke('rdp:session-save-quick', id),
  importTerminalServerFile: (): Promise<TerminalServerImportResult> => ipcRenderer.invoke('rdp:import-file'),
  exportTerminalServerFile: (id: string): Promise<TerminalServerActionResult> => ipcRenderer.invoke('rdp:export-file', id)
};
