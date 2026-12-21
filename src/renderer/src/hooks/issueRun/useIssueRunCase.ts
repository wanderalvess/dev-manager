import { useCallback, useEffect, useRef, useState } from 'react';
import type { EvidenceBugInput, EvidenceBugResult } from '../../../../shared/evidenceBug';
import type { EvidenceSession } from '../../../../shared/evidenceTypes';
import type { IssueRun } from '../../../../shared/issueRun';
import type { EvidenceStepPatch } from '../../../../preload/evidenceApi';
import { toPngDataUrl } from '../../utils/evidenceImagePaste';

const errorText = (err: unknown): string =>
  err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err);

/**
 * Evidência de um caso do fluxo. Cada alteração já é gravada pelo main; depois dela o fluxo é relido
 * (`issueRunRefresh`) para a coluna de casos mostrar o andamento novo.
 */
export function useIssueRunCase(runId: string, onRunChange: (run: IssueRun) => void, sessionId: string | undefined) {
  const [session, setSession] = useState<EvidenceSession | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sessionIdRef = useRef(sessionId);
  sessionIdRef.current = sessionId;
  const onRunChangeRef = useRef(onRunChange);
  onRunChangeRef.current = onRunChange;
  const api = window.electronAPI;

  const refreshRun = useCallback(async () => {
    try {
      onRunChangeRef.current(await api.issueRunRefresh(runId));
    } catch {
      // O andamento da coluna só fica defasado; a evidência já está gravada.
    }
  }, [api, runId]);

  useEffect(() => {
    setSession(null);
    setError(null);
    if (!sessionId) return undefined;
    let alive = true;
    setLoading(true);
    api
      .evidenceGet(sessionId)
      .then((s) => alive && setSession(s))
      .catch((err) => alive && setError(errorText(err)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [api, sessionId]);

  /** Grava uma alteração e atualiza a tela. Devolve `false` quando falhou (o erro vai em `error`). */
  const change = useCallback(
    async (fn: (id: string) => Promise<EvidenceSession>): Promise<boolean> => {
      const id = sessionIdRef.current;
      if (!id) return false;
      setBusy(true);
      try {
        const updated = await fn(id);
        if (sessionIdRef.current === id) setSession(updated);
        setError(null);
        void refreshRun();
        return true;
      } catch (err) {
        setError(errorText(err));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refreshRun]
  );

  /** Evidência já gravada pelo main (print do atalho global): só mostra e relê o fluxo. */
  const applySession = useCallback(
    (updated: EvidenceSession) => {
      if (updated.id !== sessionIdRef.current) return;
      setSession(updated);
      setError(null);
      void refreshRun();
    },
    [refreshRun]
  );

  const updateStep = (stepId: string, patch: EvidenceStepPatch) => change((id) => api.evidenceUpdateStep(id, stepId, patch));
  const removeScreenshot = (stepId: string) => change((id) => api.evidenceRemoveScreenshot(id, stepId));
  /** Cola, arrasta ou escolhe uma imagem para o passo; só a primeira vale (o passo guarda um print). */
  const setStepImage = (stepId: string, file: Blob) => change(async (id) => api.evidenceSetStepImage(id, stepId, await toPngDataUrl(file)));

  const getImage = useCallback((name: string): Promise<string | null> => (sessionId ? api.evidenceGetImage(sessionId, name) : Promise.resolve(null)), [api, sessionId]);
  const saveImage = useCallback((name: string, dataUrl: string): Promise<boolean> => (sessionId ? api.evidenceSaveImage(sessionId, name, dataUrl) : Promise.resolve(false)), [api, sessionId]);
  const bugContext = useCallback((parentKey: string, typeId?: string) => api.evidenceBugContext(parentKey, typeId), [api]);

  /** Cria o bug e recarrega a evidência: o passo passa a mostrar a chave do bug. */
  const createBug = async (input: EvidenceBugInput): Promise<EvidenceBugResult> => {
    if (!sessionId) return { success: false, error: 'Nenhuma evidência aberta.' };
    const r = await api.evidenceCreateBug(sessionId, input);
    if (r.bugKey) {
      setSession(await api.evidenceGet(sessionId));
      void refreshRun();
    }
    return r;
  };

  return { session, loading, error, busy, updateStep, removeScreenshot, setStepImage, applySession, getImage, saveImage, bugContext, createBug, clearError: () => setError(null) };
}
