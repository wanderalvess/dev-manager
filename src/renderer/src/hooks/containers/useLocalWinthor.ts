import { useCallback, useEffect, useState } from 'react';
import type { LocalWinthorStatus } from '../../../../shared/localWinthorEnv';
import { LOCAL_ENV_STORAGE_KEY, LOCAL_ENV_VALUE } from '../../utils/localWinthorTopology';

const POLL_MS = 5000;

/**
 * Ambiente WinThor instalado no Windows: guarda se o seletor está em "Local" e, enquanto estiver (e a tela ativa),
 * relê os serviços do Windows a cada poucos segundos. Só leitura.
 */
export function useLocalWinthor(isActive: boolean | undefined) {
  const [selected, setSelectedState] = useState(() => localStorage.getItem(LOCAL_ENV_STORAGE_KEY) === LOCAL_ENV_VALUE);
  const [status, setStatus] = useState<LocalWinthorStatus | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const setSelected = useCallback((value: boolean) => {
    if (value) localStorage.setItem(LOCAL_ENV_STORAGE_KEY, LOCAL_ENV_VALUE);
    else localStorage.removeItem(LOCAL_ENV_STORAGE_KEY);
    setSelectedState(value);
  }, []);

  const refresh = useCallback(async () => {
    const read = window.electronAPI?.getLocalWinthorStatus;
    if (!read) {
      setError('Esta versão do Hub não lê o ambiente local.');
      return;
    }
    setLoading(true);
    try {
      const res = await read();
      if (res.success) {
        setStatus(res.status);
        setError(undefined);
      } else setError(res.error);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selected || isActive === false) return undefined;
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [selected, isActive, refresh]);

  return { selected, setSelected, status, error, loading, refresh };
}

export type LocalWinthorState = ReturnType<typeof useLocalWinthor>;
