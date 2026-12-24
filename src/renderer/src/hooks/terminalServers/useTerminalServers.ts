import { useCallback, useEffect, useState } from 'react';
import type { TerminalServer, TerminalServerSaveResult, TerminalServersState } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { ipcErrorText } from '../../utils/ipcErrorText';
import { withNativeDialog } from '../../utils/nativeDialog';

const EMPTY: TerminalServersState = { groups: [], servers: [] };

/** Estado e ações da tela Servidores (RDP): lista, grupos, salvar, apagar e conectar. */
export function useTerminalServers() {
  const [state, setState] = useState<TerminalServersState>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [connectingId, setConnectingId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setState(await window.electronAPI.getTerminalServers());
    } catch (err) {
      setLoadError(ipcErrorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Aplica a lista nova devolvida pelo serviço; em erro, avisa e deixa a lista como estava. */
  const apply = useCallback((res: TerminalServerSaveResult): boolean => {
    if (!res.success) {
      showToast(res.error || 'Não foi possível salvar.', 'error');
      return false;
    }
    if (res.state) {
      setState(res.state);
      setLoadError(null);
    }
    return true;
  }, []);

  const saveServer = async (server: Partial<TerminalServer>) => apply(await window.electronAPI.saveTerminalServer(server));
  const deleteServer = async (id: string) => apply(await window.electronAPI.deleteTerminalServer(id));
  const saveGroup = async (group: { id?: string; name: string }) => apply(await window.electronAPI.saveTerminalServerGroup(group));
  const deleteGroup = async (id: string) => apply(await window.electronAPI.deleteTerminalServerGroup(id));

  const connect = async (server: TerminalServer) => {
    if (connectingId) return;
    setConnectingId(server.id);
    try {
      const res = await window.electronAPI.connectTerminalServer(server.id);
      if (res.success) showToast(res.message || `Abrindo ${server.name}.`, 'success');
      else showToast(res.error || 'Não consegui abrir o Terminal Server.', 'error');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Não consegui abrir o Terminal Server.', 'error');
    } finally {
      setConnectingId(null);
    }
  };

  /** Lê um arquivo .rdp escolhido no diálogo do sistema; devolve os campos para conferir no cadastro. */
  const importFile = async (): Promise<Partial<TerminalServer> | null> => {
    const res = await withNativeDialog(() => window.electronAPI.importTerminalServerFile());
    if (res.success && res.server) return res.server;
    if (!res.canceled) showToast(res.error || 'Não consegui ler o arquivo.', 'error');
    return null;
  };

  const exportFile = async (server: TerminalServer) => {
    const res = await window.electronAPI.exportTerminalServerFile(server.id);
    if (res.success) showToast(res.message || 'Arquivo .rdp salvo.', 'success');
    else if (!('canceled' in res && res.canceled)) showToast(res.error || 'Não consegui exportar.', 'error');
  };

  return { ...state, loading, loadError, reload, connectingId, applyResult: apply, importFile, exportFile, saveServer, deleteServer, saveGroup, deleteGroup, connect };
}
