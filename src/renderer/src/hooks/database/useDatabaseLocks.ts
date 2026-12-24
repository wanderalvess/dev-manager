import { useCallback, useEffect, useRef, useState } from 'react';
import type { DbLocksResult } from '../../../../shared/databaseLockTypes';
import type { DatabaseConnectionConfig } from '../../../../shared/types';

const REFRESH_MS = 5000;

/** Travas da conexão. Com a atualização automática, a próxima leitura só é marcada depois que a anterior volta. */
export function useDatabaseLocks(connection: DatabaseConnectionConfig) {
  const [read, setRead] = useState<{ result: DbLocksResult; at: Date } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const connectionRef = useRef(connection);
  connectionRef.current = connection;
  const lastRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++lastRequest.current;
    setIsLoading(true);
    let result: DbLocksResult;
    try {
      const response = await window.electronAPI?.listDbLocks?.(connectionRef.current);
      result = response ?? { success: false, supported: true, sessions: [], error: 'Recurso indisponível nesta versão do Hub.' };
    } catch (err) {
      result = { success: false, supported: true, sessions: [], error: err instanceof Error ? err.message : String(err) };
    }
    if (request !== lastRequest.current) return;
    setRead({ result, at: new Date() });
    setIsLoading(false);
  }, []);

  useEffect(() => {
    setRead(null);
    void load();
  }, [connection.id, load]);

  useEffect(() => {
    if (!autoRefresh || isLoading) return undefined;
    const timer = setTimeout(() => void load(), REFRESH_MS);
    return () => clearTimeout(timer);
  }, [autoRefresh, isLoading, load]);

  return { read, isLoading, autoRefresh, setAutoRefresh, load };
}
