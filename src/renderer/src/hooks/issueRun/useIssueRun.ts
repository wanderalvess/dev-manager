import { useCallback, useEffect, useState } from 'react';
import type { IssueRun, IssueRunListItem } from '../../../../shared/issueRun';
import { nextIssueRunStage, previousIssueRunStage } from '../../../../shared/issueRun';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';
import { errorText } from '../../utils/issueRunView';

/** Estado da página "Testar pela issue": o fluxo aberto (ou a lista para retomar), erro e ocupado. */
export function useIssueRun(isActive: boolean) {
  const api = window.electronAPI;
  const [run, setRun] = useState<IssueRun | null>(null);
  /** `null` até a primeira leitura. */
  const [list, setList] = useState<IssueRunListItem[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fail = useCallback((err: unknown) => setError(errorText(err)), []);

  const refreshList = useCallback(async () => {
    try {
      setList(await api.issueRunList());
      setListError(null);
    } catch (err) {
      setListError(errorText(err));
    }
  }, [api]);

  // A página fica montada ao trocar de aba: recarrega a lista ao voltar para ela, se não há fluxo aberto.
  useEffect(() => {
    if (isActive && !run) void refreshList();
  }, [isActive, run, refreshList]);

  const guarded = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true);
      setError(null);
      try {
        await action();
      } catch (err) {
        fail(err);
      } finally {
        setBusy(false);
      }
    },
    [fail]
  );

  const create = useCallback((issue: string) => guarded(async () => setRun(await api.issueRunCreate({ issue: issue.trim() }))), [api, guarded]);
  const open = useCallback((id: string) => guarded(async () => setRun(await api.issueRunGet(id))), [api, guarded]);

  const remove = useCallback(
    async (item: IssueRunListItem) => {
      const ok = await requestConfirm({
        title: 'Excluir este teste?',
        message: `O teste de ${item.issueKey} sai da lista. As evidências já gravadas continuam em Evidências.`,
        confirmLabel: 'Excluir',
        tone: 'danger'
      });
      if (!ok) return;
      await guarded(async () => {
        await api.issueRunDelete(item.id);
        showToast(`Teste de ${item.issueKey} excluído.`);
        await refreshList();
      });
    },
    [api, guarded, refreshList]
  );

  const leave = useCallback(() => {
    setRun(null);
    setError(null);
  }, []);

  const goTo = useCallback(
    (pick: typeof nextIssueRunStage) => {
      if (!run) return;
      const stage = pick(run.stage);
      if (stage === run.stage) return;
      void guarded(async () => setRun(await api.issueRunUpdate(run.id, { stage })));
    },
    [api, guarded, run]
  );

  const next = useCallback(() => goTo(nextIssueRunStage), [goTo]);
  const back = useCallback(() => goTo(previousIssueRunStage), [goTo]);

  return { run, setRun, list, listError, busy, error, setError, create, open, remove, leave, next, back, refreshList };
}
