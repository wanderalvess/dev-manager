import { useCallback, useEffect, useRef, useState } from 'react';
import type { DbInvalidObjectsResult, DbObjectRef, DbRecompileResult } from '../../../../shared/databaseCodeTypes';
import type { DatabaseConnectionConfig } from '../../../../shared/types';
import { runRecompile, type RecompileProgress, type RecompileSummary } from '../../utils/recompileRun';

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** Objetos inválidos da conexão e a recompilação em andamento. Fechar a janela para a recompilação. */
export function useInvalidObjects(connection: DatabaseConnectionConfig) {
  const [list, setList] = useState<DbInvalidObjectsResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState<RecompileProgress | null>(null);
  const [summary, setSummary] = useState<RecompileSummary | null>(null);
  const cancelled = useRef(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await window.electronAPI?.listInvalidDbObjects?.(connection);
      setList(result ?? { success: false, supported: true, objects: [], error: 'Recurso indisponível nesta versão do Hub.' });
    } catch (err) {
      setList({ success: false, supported: true, objects: [], error: errorText(err) });
    } finally {
      setIsLoading(false);
    }
  }, [connection]);

  useEffect(() => {
    void load();
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, [load]);

  const recompile = async (objects: DbObjectRef[]) => {
    cancelled.current = false;
    setSummary(null);
    const one = (ref: DbObjectRef): Promise<DbRecompileResult> =>
      window.electronAPI.recompileDbObject(connection, ref).catch((err) => ({ success: false, valid: false, errors: [], error: errorText(err) }));
    const result = await runRecompile(objects, one, { onProgress: setProgress, isCancelled: () => cancelled.current });
    setProgress(null);
    setSummary(result);
    await load();
  };

  const stop = () => {
    cancelled.current = true;
  };

  return { list, isLoading, progress, summary, load, recompile, stop };
}
