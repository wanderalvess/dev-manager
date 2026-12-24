import { useEffect, useRef, useState } from 'react';
import type { DatabaseConnectionConfig } from '../../../../shared/types';
import type { ImportPlan } from '../../utils/import/importPlan';
import { runImport, type ImportOutcome, type ImportProgress } from '../../utils/import/importRun';

/**
 * O driver do Oracle não interrompe quem espera uma trava: o banco só responde quando a outra sessão a solta. Depois
 * deste tempo a tela segue, e a sessão termina sozinha sem confirmar nada.
 */
const STOP_GRACE_MS = 4000;

interface Run {
  stopped: boolean;
  sessionId?: string;
  giveUp: () => void;
}

/** Gravação de uma importação: sessão própria, progresso e parada. Sair da tela no meio também desfaz. */
export function useImportRun(connection: DatabaseConnectionConfig, table: string) {
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  const [isStopping, setIsStopping] = useState(false);
  const running = useRef<Run | null>(null);

  const stop = () => {
    const run = running.current;
    if (!run || run.stopped) return;
    run.stopped = true;
    setIsStopping(true);
    setTimeout(run.giveUp, STOP_GRACE_MS);
    if (run.sessionId) void window.electronAPI?.cancelDbSession?.(run.sessionId).catch(() => undefined);
  };
  const stopRef = useRef(stop);
  stopRef.current = stop;
  useEffect(() => () => stopRef.current(), []);

  const start = async (plan: ImportPlan) => {
    const api = window.electronAPI;
    if (!api || running.current) return;
    const run: Run = { stopped: false, giveUp: () => undefined };
    const gaveUp = new Promise<void>((resolve) => (run.giveUp = resolve));
    running.current = run;
    setOutcome(null);
    setProgress({ done: 0, total: plan.rows.length, errors: 0 });
    let result: ImportOutcome;
    try {
      const { sessionId } = await api.openDbSession(connection, false);
      run.sessionId = sessionId;
      try {
        result = await runImport(
          {
            insertRows: (batch) => api.insertDbSessionRows(sessionId, batch),
            commit: () => api.commitDbSession(sessionId),
            rollback: () => api.rollbackDbSession(sessionId)
          },
          table,
          plan,
          setProgress,
          { isStopped: () => run.stopped, gaveUp }
        );
      } finally {
        // Com o banco preso numa trava, fechar também espera
        await Promise.race([api.closeDbSession(sessionId).catch(() => undefined), gaveUp]);
      }
    } catch (err) {
      result = { status: 'failed', lines: [], more: false, error: err instanceof Error ? err.message : String(err) };
    }
    running.current = null;
    setProgress(null);
    setIsStopping(false);
    setOutcome(result);
  };

  return { progress, outcome, isRunning: progress !== null, isStopping, start, stop, clearOutcome: () => setOutcome(null) };
}
