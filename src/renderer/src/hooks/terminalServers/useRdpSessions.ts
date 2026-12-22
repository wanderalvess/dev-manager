import { useCallback, useEffect, useState } from 'react';
import type { RdpBounds, RdpQuickConnectInput, RdpSession, TerminalServer } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';

/**
 * Abas de sessão RDP embutidas no Hub. O estado verdadeiro das sessões mora no processo principal (elas sobrevivem a
 * trocar de tela); aqui ficam a lista de abas, a aba ativa e os avisos. `supported` é null enquanto o app descobre se
 * há suporte (só no desktop, Windows); sem suporte, a tela abre o servidor no Área de Trabalho Remota do Windows.
 */
export function useRdpSessions() {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [sessions, setSessions] = useState<Record<string, RdpSession>>({});
  const [tabs, setTabs] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const upsert = useCallback((session: RdpSession) => {
    setSessions((prev) => ({ ...prev, [session.id]: session }));
    setTabs((prev) => (prev.includes(session.id) ? prev : [...prev, session.id]));
  }, []);

  useEffect(() => {
    let alive = true;
    const api = window.electronAPI;
    api
      .rdpSessionsSupported()
      .then(async (ok) => {
        if (!alive) return;
        setSupported(ok);
        if (!ok) return;
        const list = await api.rdpListSessions();
        if (!alive) return;
        list.forEach(upsert);
        setActiveId((prev) => prev ?? list[0]?.id ?? null);
      })
      .catch(() => alive && setSupported(false));
    const off = api.onRdpSessionEvent(upsert);
    return () => {
      alive = false;
      off();
    };
  }, [upsert]);

  /** Abre (ou volta para) a sessão do servidor. `area` é a área da aba em pixels físicos, para dimensionar a sessão. */
  const open = useCallback(
    async (server: TerminalServer, area: RdpBounds | null) => {
      const res = await window.electronAPI.rdpOpenSession(server.id, area);
      if (!res.success) {
        showToast(res.error || 'Não consegui abrir a sessão.', 'error');
        return;
      }
      if (res.session) upsert(res.session);
      setActiveId(server.id);
    },
    [upsert]
  );

  /** Abre uma sessão sem cadastro; devolve se abriu, para o diálogo saber se pode fechar. */
  const openQuick = useCallback(
    async (input: RdpQuickConnectInput, area: RdpBounds | null): Promise<boolean> => {
      const res = await window.electronAPI.rdpOpenQuickSession(input, area).catch((err: unknown) => ({ success: false, error: err instanceof Error ? err.message : String(err), session: undefined }));
      if (!res.success || !res.session) {
        showToast(res.error || 'Não consegui abrir a sessão.', 'error');
        return false;
      }
      upsert(res.session);
      setActiveId(res.session.id);
      return true;
    },
    [upsert]
  );

  const close = useCallback(
    async (id: string) => {
      await window.electronAPI.rdpCloseSession(id);
      const index = tabs.indexOf(id);
      const next = tabs.filter((t) => t !== id);
      setTabs(next);
      setSessions(({ [id]: _removed, ...rest }) => rest);
      // Fechando a aba ativa, passa para a vizinha da esquerda (ou a primeira)
      setActiveId((current) => (current === id ? (next[Math.max(0, index - 1)] ?? null) : current));
    },
    [tabs]
  );

  const reconnect = useCallback(async (id: string) => {
    const res = await window.electronAPI.rdpReconnectSession(id);
    if (!res.success) showToast(res.error || 'Não consegui reconectar.', 'error');
  }, []);

  const disconnect = useCallback(async (id: string) => {
    const res = await window.electronAPI.rdpDisconnectSession(id);
    if (!res.success) showToast(res.error || 'Não consegui desconectar.', 'error');
  }, []);

  const tabList = tabs.map((id) => sessions[id]).filter((s): s is RdpSession => Boolean(s));
  const active = activeId ? sessions[activeId] : undefined;

  return { supported, sessions, tabs: tabList, active, activeId: active ? activeId : null, setActiveId, open, openQuick, close, reconnect, disconnect };
}
