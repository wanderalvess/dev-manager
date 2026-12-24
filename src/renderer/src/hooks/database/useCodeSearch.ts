import { useEffect, useRef, useState } from 'react';
import type { DbCodeSearchRequest, DbCodeSearchResult } from '../../../../shared/databaseCodeTypes';
import type { DatabaseConnectionConfig } from '../../../../shared/types';

const FAILED: DbCodeSearchResult = { success: false, objects: [], totalLines: 0, truncated: false, wrapped: 0, executionTimeMs: 0 };

/** Busca no código do banco. Com `initialText` (botão direito num objeto) já abre procurando o nome como palavra inteira. */
export function useCodeSearch(connection: DatabaseConnectionConfig, initialText = '') {
  const [text, setText] = useState(initialText);
  const [wholeWord, setWholeWord] = useState(true);
  const [ran, setRan] = useState<{ request: DbCodeSearchRequest; result: DbCodeSearchResult } | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const runId = useRef(0);

  const run = async (request: DbCodeSearchRequest) => {
    const id = ++runId.current;
    setIsRunning(true);
    let result: DbCodeSearchResult;
    try {
      result = (await window.electronAPI?.searchDbCode?.(connection, request)) ?? { ...FAILED, error: 'Recurso indisponível nesta versão do Hub.' };
    } catch (err) {
      result = { ...FAILED, error: err instanceof Error ? err.message : String(err) };
    }
    if (id !== runId.current) return;
    setRan({ request, result });
    setIsRunning(false);
  };

  useEffect(() => {
    if (initialText) void run({ text: initialText, wholeWord: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { text, setText, wholeWord, setWholeWord, ran, isRunning, search: () => run({ text: text.trim(), wholeWord }) };
}
