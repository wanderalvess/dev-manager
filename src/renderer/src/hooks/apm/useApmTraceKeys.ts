import { useEffect } from 'react';
import type { TraceSummary } from '../../../../shared/types';
import { findNextTraceId } from '../../utils/apmUiUtils';

interface UseApmTraceKeysParams {
  /** Só na lista de traces visível: as telas ficam montadas em segundo plano. */
  enabled: boolean;
  searchInputRef: React.RefObject<HTMLInputElement>;
  traces: TraceSummary[];
  selectedTraceId: string | null;
  openTrace: (traceId: string) => void;
  closeTrace: () => void;
}

const isTyping = () => {
  const element = document.activeElement as HTMLElement | null;
  return !!element && (['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName) || element.isContentEditable);
};

/** Atalhos da lista de traces: setas ou j/k navegam, `/` busca e Esc fecha o painel. */
export function useApmTraceKeys({
  enabled, searchInputRef, traces, selectedTraceId, openTrace, closeTrace
}: UseApmTraceKeysParams) {
  useEffect(() => {
    if (!enabled) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || isTyping()) return;
      if (document.querySelector('[aria-modal="true"]')) return;

      if (event.key === '/') {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (event.key === 'Escape') {
        if (selectedTraceId) closeTrace();
        return;
      }
      const direction =
        event.key === 'ArrowDown' || event.key === 'j' ? 'next' : event.key === 'ArrowUp' || event.key === 'k' ? 'prev' : null;
      if (!direction || traces.length === 0) return;
      event.preventDefault();
      const targetId = findNextTraceId(traces, selectedTraceId, direction);
      if (targetId && targetId !== selectedTraceId) openTrace(targetId);
    };
    // Captura: roda antes de o modal tratar o Esc, enquanto ele ainda está na página
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [enabled, searchInputRef, traces, selectedTraceId, openTrace, closeTrace]);
}
