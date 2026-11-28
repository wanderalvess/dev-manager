import { useCallback, useEffect, useState } from 'react';
import type { KbDivergenceReport } from '../../../../shared/knowledgeBaseTypes';
import { friendlyKbError } from '../../utils/knowledgeBaseView';

/** Carrega o relatório de divergências código × TDN da Base de Conhecimento. */
export function useKbDivergences() {
  const [report, setReport] = useState<KbDivergenceReport | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setReport(await window.electronAPI.kbDivergences(undefined, 200));
    } catch (err) {
      setError(friendlyKbError(err instanceof Error ? err.message : String(err)));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { report, isLoading, error, reload: load };
}
