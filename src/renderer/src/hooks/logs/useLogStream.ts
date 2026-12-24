import { useState, useEffect, useCallback, useRef } from 'react';
import type { Dispatch, RefObject, MutableRefObject, SetStateAction } from 'react';
import { RealtimeLogSource, LogWatchStatus, LogChunkEvent } from '../../../../shared/types';
import { appendCapped, applyChunk, queueChunk } from '../../utils/logTailBuffer';

interface UseLogStreamParams {
  activeSource: RealtimeLogSource;
  initialLinesCount: number;
  isActive?: boolean;
  isPaused: boolean;
  isAutoScroll: boolean;
  scrollContainerRef: RefObject<HTMLDivElement>;
  isAutoScrollingRef: MutableRefObject<boolean>;
  setHasNewLinesBelow: Dispatch<SetStateAction<boolean>>;
  setActiveErrorIndex: Dispatch<SetStateAction<number>>;
}

/** Watch do arquivo ativo, polling de status e recebimento de chunks em tempo real. */
export function useLogStream({
  activeSource,
  initialLinesCount,
  isActive,
  isPaused,
  isAutoScroll,
  scrollContainerRef,
  isAutoScrollingRef,
  setHasNewLinesBelow,
  setActiveErrorIndex
}: UseLogStreamParams) {
  const [lines, setLines] = useState<string[]>([]);
  const [status, setStatus] = useState<LogWatchStatus | null>(null);
  // Em pausa, o que chega espera aqui: a lista na tela não se mexe
  const pendingRef = useRef<string[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  // Campos soltos: recarregar as configurações cria outro objeto e não pode reiniciar a leitura
  const { id: sourceId, filePath, encoding = 'utf-8' } = activeSource;

  const clearPending = useCallback(() => {
    pendingRef.current = [];
    setPendingCount(0);
  }, []);

  useEffect(() => {
    clearPending();
    setLines([]);
    setStatus(null);
    setHasNewLinesBelow(false);
    setActiveErrorIndex(-1);
    if (!filePath || !window.electronAPI?.startLogWatch) return;

    let cancelled = false;
    window.electronAPI
      .startLogWatch(sourceId, filePath, initialLinesCount, encoding)
      .then((result) => {
        if (cancelled) return;
        setStatus(result.status);
        setLines(result.initialLines || []);
        setTimeout(() => {
          if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
          }
        }, 80);
      })
      .catch((err: any) => {
        if (cancelled) return;
        console.error('[LogsPage] Falha ao iniciar watch do arquivo:', err);
        setStatus({
          sourceId,
          filePath,
          exists: false,
          fileSizeBytes: 0,
          watching: false,
          error: err?.message || 'Não foi possível abrir o arquivo'
        });
      });

    return () => {
      cancelled = true;
      window.electronAPI?.stopLogWatch?.(sourceId);
    };
  }, [sourceId, filePath, encoding, initialLinesCount, clearPending, scrollContainerRef, setHasNewLinesBelow, setActiveErrorIndex]);

  // Checagem periódica do status do arquivo
  useEffect(() => {
    if (!window.electronAPI?.checkLogFile || !filePath || isActive === false) return;

    let cancelled = false;
    const interval = setInterval(async () => {
      try {
        const currentStatus = await window.electronAPI.checkLogFile(filePath, sourceId);
        if (cancelled) return;
        setStatus((prev) =>
          prev &&
          prev.exists === currentStatus.exists &&
          prev.fileSizeBytes === currentStatus.fileSizeBytes &&
          prev.lastModified === currentStatus.lastModified &&
          prev.error === currentStatus.error
            ? prev
            : currentStatus
        );
      } catch {
        // Silencioso
      }
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [sourceId, filePath, isActive]);

  const scrollToEnd = useCallback(() => {
    isAutoScrollingRef.current = true;
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      }
    });
  }, [isAutoScrollingRef, scrollContainerRef]);

  // Ouvir novos chunks de log emitidos pelo backend
  useEffect(() => {
    if (!window.electronAPI?.onLogChunk) return;

    const unsubscribe = window.electronAPI.onLogChunk((chunk: LogChunkEvent) => {
      if (chunk.sourceId !== sourceId) return;

      if (isPaused) {
        pendingRef.current = queueChunk(pendingRef.current, chunk);
        setPendingCount(pendingRef.current.length);
        return;
      }

      setLines((prev) => applyChunk(prev, chunk));
      if (chunk.truncatedOrRotated) return;
      if (isAutoScroll) scrollToEnd();
      else setHasNewLinesBelow(true);
    });

    return () => {
      unsubscribe();
    };
  }, [sourceId, isPaused, isAutoScroll, scrollToEnd, setHasNewLinesBelow]);

  // Ao retomar, a fila entra de uma vez, na ordem em que chegou
  useEffect(() => {
    if (isPaused || pendingRef.current.length === 0) return;
    const pending = pendingRef.current;
    clearPending();
    setLines((prev) => appendCapped(prev, pending));
    if (isAutoScroll) scrollToEnd();
    else setHasNewLinesBelow(true);
  }, [isPaused, isAutoScroll, clearPending, scrollToEnd, setHasNewLinesBelow]);

  return { lines, setLines, status, setStatus, pendingCount };
}
