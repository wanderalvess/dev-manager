import { useEffect, useState } from 'react';
import type { AzureInstallProgress } from '../../../../shared/azureInstallProgress';
import { mergeProgress } from '../../utils/issueRunInstallProgress';
import type { Companion, CompanionStatus } from '../../utils/issueRunCompanions';

/** Escolha e instalação das outras rotinas citadas na issue. Nada vem marcado: ser citada não prova que é necessária. */
export function useCompanionInstall(companions: Companion[], onInstalled: () => void) {
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [status, setStatus] = useState<Record<string, CompanionStatus>>({});
  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [progress, setProgress] = useState<AzureInstallProgress | null>(null);
  const selected = companions.filter((c) => checked.has(c.key));

  useEffect(() => {
    if (!runningKey) return;
    setProgress(null);
    const unsubscribe = window.electronAPI?.onAzureInstallProgress?.((p) => setProgress((prev) => mergeProgress(prev, p)));
    return () => unsubscribe?.();
  }, [runningKey]);

  const toggle = (key: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  /** Uma por vez; a falha de uma não impede as outras e a marcação dela fica para tentar de novo. */
  const run = async () => {
    if (runningKey) return;
    for (const item of selected) {
      setRunningKey(item.key);
      setStatus((prev) => ({ ...prev, [item.key]: { state: 'running' } }));
      let result: CompanionStatus = { state: 'done' };
      try {
        const res = await window.electronAPI.installAzureRoutine({ routineCodeOrName: item.routine, version: item.version, backupExisting: true });
        if (!res.success) result = { state: 'error', message: res.message || res.error || 'Falha ao instalar a rotina do Azure.' };
      } catch (err: any) {
        result = { state: 'error', message: err?.message || 'Erro inesperado ao instalar a rotina.' };
      }
      setStatus((prev) => ({ ...prev, [item.key]: result }));
      if (result.state === 'done') toggle(item.key);
    }
    setRunningKey(null);
    onInstalled();
  };

  return { checked, toggle, selected, status, running: runningKey !== null, progress, run };
}
