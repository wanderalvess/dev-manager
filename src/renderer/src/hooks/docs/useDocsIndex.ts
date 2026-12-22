import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocsIndexProgress, DocsIndexStatus } from '../../../../shared/types';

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

  const handleReindex = async () => {
    if (!window.electronAPI || isIndexingRef.current) return;
    isIndexingRef.current = true;
    setIsIndexing(true);
    setProgress(null);
    setIndexError(null);
    try {
      const updated = await window.electronAPI.reindexDocs();
      setStatus(updated);
    } catch (err: any) {
      console.error('Erro ao indexar documentação:', err);
      setIndexError(err?.message || 'Falha ao indexar documentação.');
    } finally {
      isIndexingRef.current = false;
      setIsIndexing(false);
      setProgress(null);
    }
  };

  return { status, isIndexing, progress, indexError, loadStatus, handleReindex };
}
