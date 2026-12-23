import { useCallback, useEffect, useState } from 'react';
import type { LocalWinthorStatus } from '../../../../shared/localWinthorEnv';

const POLL_MS = 5000;
/** Só o cartão da escolha mostra o ambiente: basta saber de vez em quando se ele está no ar. */
const POLL_HIDDEN_MS = 30_000;

/**
 * Ambiente WinThor instalado no Windows: relê os serviços enquanto a tela está ativa, a cada poucos segundos quando
 * o ambiente local está aberto (`visible`) e mais devagar quando só o resumo dele aparece. Só leitura.
 */
export function useLocalWinthor(isActive: boolean | undefined, visible: boolean) {
  const [status, setStatus] = useState<LocalWinthorStatus | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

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
    if (isActive === false) return undefined;
    void refresh();
    const timer = setInterval(() => void refresh(), visible ? POLL_MS : POLL_HIDDEN_MS);
    return () => clearInterval(timer);
  }, [visible, isActive, refresh]);

  return { status, error, loading, refresh };
}

export type LocalWinthorState = ReturnType<typeof useLocalWinthor>;
