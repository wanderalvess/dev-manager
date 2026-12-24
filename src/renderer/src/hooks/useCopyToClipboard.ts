import { useCallback, useEffect, useRef, useState } from 'react';
import { showToast } from '../components/ToastHost';
import { copyText } from '../utils/clipboard';

export { copyText };

/**
 * Copia texto e mantém a "chave copiada" ativa por `resetMs`, para o feedback no botão. Só marca como copiado se copiou
 * mesmo; quando falha, avisa num toast e devolve `false`.
 */
export function useCopyToClipboard(resetMs: number = 1500) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const copy = useCallback(
    async (text: string, key: string = text): Promise<boolean> => {
      const ok = await copyText(text);
      if (!ok) {
        showToast('Não foi possível copiar. Selecione o texto e use Ctrl+C.', 'error');
        return false;
      }
      setCopiedKey(key);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedKey(null), resetMs);
      return true;
    },
    [resetMs]
  );

  return { copy, copiedKey };
}
