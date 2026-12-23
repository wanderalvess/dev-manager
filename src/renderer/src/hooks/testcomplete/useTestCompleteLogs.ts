import { useCallback, useEffect, useRef, useState } from 'react';
import type { TestCompleteLogCheck, TestCompleteResult } from '../../../../shared/testCompleteTypes';
import { showToast } from '../../components/ToastHost';
import { errorText } from '../../utils/issueRunView';
import { sortByLogStart } from '../../utils/testCompleteView';

export interface LogRow {
  filePath: string;
  fileName: string;
  /** null enquanto o arquivo está na fila ou sendo lido. */
  check: TestCompleteLogCheck | null;
  /** De 0 a 1, durante a leitura. */
  progress: number;
}

const nameOf = (filePath: string) => filePath.split(/[\\/]/).pop() ?? filePath;

/** Logs escolhidos e a leitura deles, um por vez: dois logs grandes juntos disputariam o disco. */
export function useTestCompleteLogs() {
  const [rows, setRows] = useState<LogRow[]>([]);
  const [result, setResult] = useState<TestCompleteResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const known = useRef(new Set<string>());
  const queue = useRef<Promise<void>>(Promise.resolve());

  const patch = useCallback((filePath: string, change: Partial<LogRow>) => {
    setRows((list) => list.map((row) => (row.filePath === filePath ? { ...row, ...change } : row)));
  }, []);

  useEffect(
    () => window.electronAPI?.onTestCompleteProgress(({ filePath, readBytes, totalBytes }) => patch(filePath, { progress: totalBytes ? readBytes / totalBytes : 0 })),
    [patch]
  );

  const add = useCallback(
    (paths: readonly string[]) => {
      // O Windows não diferencia maiúsculas: o mesmo arquivo escolhido de dois jeitos entra uma vez só.
      const fresh = paths.filter((filePath) => {
        const key = filePath.toLowerCase();
        if (known.current.has(key)) return false;
        known.current.add(key);
        return true;
      });
      setRows((list) => [...list, ...fresh.map((filePath) => ({ filePath, fileName: nameOf(filePath), check: null, progress: 0 }))]);
      for (const filePath of fresh) {
        queue.current = queue.current.then(async () => {
          if (!known.current.has(filePath.toLowerCase())) return;
          try {
            patch(filePath, { check: await window.electronAPI.testCompleteInspect(filePath) });
          } catch (err) {
            patch(filePath, { check: { filePath, fileName: nameOf(filePath), sizeBytes: 0, log: null, problem: errorText(err) } });
          }
        });
      }
      if (paths.length > 0 && fresh.length === 0) showToast('Estes logs já estão na lista.', 'info');
    },
    [patch]
  );

  const remove = useCallback((filePath: string) => {
    known.current.delete(filePath.toLowerCase());
    setRows((list) => list.filter((row) => row.filePath !== filePath));
  }, []);

  const guarded = useCallback(async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (err) {
      showToast(errorText(err), 'error');
    }
  }, []);

  const chooseFiles = useCallback(() => guarded(async () => add(await window.electronAPI.testCompleteChooseFiles())), [add, guarded]);

  const addFrom = useCallback(
    (paths: string[]) => {
      if (paths.length === 0) showToast('Nenhum arquivo .mht nesta pasta. Se os logs estão em .zip ou .7z, descompacte antes.', 'info');
      else add(paths);
    },
    [add]
  );
  const chooseFolder = useCallback(
    () =>
      guarded(async () => {
        const paths = await window.electronAPI.testCompleteChooseFolder();
        if (paths) addFrom(paths);
      }),
    [addFrom, guarded]
  );
  const drop = useCallback(
    (files: File[]) =>
      guarded(async () => {
        const paths = files.map((file) => window.electronAPI.testCompleteDroppedPath(file)).filter(Boolean);
        if (paths.length > 0) addFrom(await window.electronAPI.testCompleteExpandPaths(paths));
      }),
    [addFrom, guarded]
  );

  const analyze = useCallback(
    () =>
      guarded(async () => {
        setAnalyzing(true);
        try {
          const ready = sortByLogStart(rows.filter((row) => row.check?.log)).map((row) => row.filePath);
          const analysis = await window.electronAPI.testCompleteAnalyze(ready);
          setResult(analysis);
          window.electronAPI.testCompleteKeepResult(analysis).catch((err) => {
            showToast(`Este resultado não entrou em Comparações recentes: ${errorText(err)}`, 'error');
          });
        } finally {
          setAnalyzing(false);
        }
      }),
    [guarded, rows]
  );

  return { rows, result, analyzing, chooseFiles, chooseFolder, drop, remove, analyze, showResult: setResult, closeResult: () => setResult(null) };
}
