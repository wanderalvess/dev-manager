import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocsIndexProgress, DocsIndexStatus } from '../../../../shared/types';
import { ipcErrorText } from '../../utils/ipcErrorText';

/** Estado do índice RAG: status, indexação e progresso emitido pelo main. */
export function useDocsIndex() {
  const [status, setStatus] = useState<DocsIndexStatus | null>(null);
  const [isIndexing, setIsIndexing] = useState<boolean>(false);
  const [progress, setProgress] = useState<DocsIndexProgress | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);

  const isIndexingRef = useRef(false);

  const loadStatus = useCallback(async () => {
    if (window.electronAPI) {
      setStatus(await window.electronAPI.getDocsIndexStatus());
    }
  }, []);

  useEffect(() => {
    const unsubIndex = window.electronAPI?.onDocsIndexProgress?.(setProgress);
    // Reindexação automática (arquivo mudou no disco): a lista aberta acompanha.
    const unsubWatch = window.electronAPI?.onDocsReindexComplete?.(setStatus);
    return () => {
      unsubIndex?.();
      unsubWatch?.();
    };
  }, []);

  /** Devolve `false` se não atualizou: já havia uma atualização em andamento, ou deu erro. */
  const handleReindex = async (): Promise<boolean> => {
    if (!window.electronAPI || isIndexingRef.current) return false;
    isIndexingRef.current = true;
    setIsIndexing(true);
    setProgress(null);
    setIndexError(null);
    try {
      const updated = await window.electronAPI.reindexDocs();
      setStatus(updated);
      return true;
    } catch (err) {
      console.error('Erro ao indexar documentação:', err);
      setIndexError(ipcErrorText(err));
      return false;
    } finally {
      isIndexingRef.current = false;
      setIsIndexing(false);
      setProgress(null);
    }
  };

  return { status, isIndexing, progress, indexError, loadStatus, handleReindex };
}
