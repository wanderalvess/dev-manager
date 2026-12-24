import { useCallback, useEffect, useRef, useState } from 'react';
import type { SpikeListEntry } from '../../../../preload/spikeApi';
import { applySpikeInput, type SpikeDocumentInput } from '../../../../shared/spikeDocument';
import type { SpikeCommentMode, SpikeJiraPreview, SpikeJiraResult } from '../../../../shared/spikeJira';
import type { SpikeCreateInput, SpikeView } from '../../../../shared/spikeView';
import { showToast } from '../../components/ToastHost';

const errorText = (err: unknown): string => (err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err));
const SAVE_DELAY_MS = 600;

export type SpikeSaveState = 'saved' | 'saving' | 'pending' | 'error';

/** Estado do documento de Spike aberto. A edição aparece na hora e é gravada em seguida, em lote. */
export function useSpike(isActive: boolean) {
  const api = window.electronAPI;
  const [list, setList] = useState<SpikeListEntry[]>([]);
  const [view, setView] = useState<SpikeView | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<SpikeSaveState>('saved');
  const pending = useRef<{ id: string; patch: SpikeDocumentInput } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fail = useCallback((err: unknown) => showToast(errorText(err), 'error'), []);

  const refreshList = useCallback(async () => {
    try {
      setList(await api.spikeList());
    } catch (err) {
      fail(err);
    }
  }, [api, fail]);

  useEffect(() => {
    if (isActive) void refreshList();
  }, [isActive, refreshList]);

  const flush = useCallback(async (): Promise<void> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const job = pending.current;
    if (!job) return;
    pending.current = null;
    setSaveState('saving');
    try {
      const saved = await api.spikeUpdate(job.id, job.patch);
      // Se o usuário continuou digitando, o texto da tela é mais novo que a resposta: só as pendências e os passos vêm dela.
      setView((current) => (current && current.doc.sessionId === job.id ? { ...saved, doc: pending.current ? current.doc : saved.doc } : current));
      setSaveState(pending.current ? 'pending' : 'saved');
    } catch (err) {
      // Edições feitas durante a tentativa ficam por cima das que falharam, para a próxima gravação levar tudo.
      const newer = (pending.current as { id: string; patch: SpikeDocumentInput } | null)?.patch ?? {};
      pending.current = { id: job.id, patch: { ...job.patch, ...newer } };
      setSaveState('error');
      fail(err);
    }
  }, [api, fail]);

  // Sair da tela ou fechar o documento grava o que ainda está na fila.
  useEffect(() => () => void flush(), [flush]);

  const change = useCallback(
    (patch: SpikeDocumentInput) => {
      setView((current) => {
        if (!current) return current;
        pending.current = { id: current.doc.sessionId, patch: { ...(pending.current?.patch ?? {}), ...patch } };
        return { ...current, doc: applySpikeInput(current.doc, patch) };
      });
      setSaveState('pending');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
    },
    [flush]
  );

  const run = useCallback(
    async <T,>(task: () => Promise<T>): Promise<T | undefined> => {
      setBusy(true);
      try {
        return await task();
      } catch (err) {
        fail(err);
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [fail]
  );

  const open = useCallback((sessionId: string) => run(async () => setView(await api.spikeGet(sessionId))), [api, run]);

  const create = useCallback(
    (input: SpikeCreateInput) =>
      run(async () => {
        const created = await api.spikeCreate(input);
        if (created.warning) showToast(created.warning, 'error');
        setView(created);
        void refreshList();
      }),
    [api, refreshList, run]
  );

  const close = useCallback(async () => {
    await flush();
    setView(null);
    void refreshList();
  }, [flush, refreshList]);

  const reload = useCallback(async () => {
    const id = view?.doc.sessionId;
    if (!id) return;
    await flush();
    await run(async () => setView(await api.spikeGet(id)));
  }, [api, flush, run, view?.doc.sessionId]);

  const remove = useCallback(
    (sessionId: string) =>
      run(async () => {
        await api.spikeDelete(sessionId);
        setView((current) => (current?.doc.sessionId === sessionId ? null : current));
        await refreshList();
      }),
    [api, refreshList, run]
  );

  const report = useCallback(
    async (withPdf: boolean) => {
      const id = view?.doc.sessionId;
      if (!id) return;
      await flush();
      await run(async () => {
        await api.spikeReport(id, withPdf);
        const opened = await api.spikeOpenFile(id, withPdf ? 'pdf' : 'html');
        showToast(opened ? `Documento gerado em ${withPdf ? 'PDF' : 'HTML'}.` : 'Documento gerado, mas não foi possível abrir o arquivo. Use "Abrir pasta".', opened ? 'success' : 'error');
      });
    },
    [api, flush, run, view?.doc.sessionId]
  );

  /** Prévia do que vai para o Jira; grava antes o que estiver na fila, para a prévia mostrar o texto atual. */
  const previewJira = useCallback(
    async (mode: SpikeCommentMode): Promise<SpikeJiraPreview | undefined> => {
      const id = view?.doc.sessionId;
      if (!id) return undefined;
      await flush();
      try {
        return await api.spikePreviewJira(id, mode);
      } catch (err) {
        fail(err);
        return undefined;
      }
    },
    [api, fail, flush, view?.doc.sessionId]
  );

  const publishJira = useCallback(
    async (input: { mode: SpikeCommentMode; comment?: string }): Promise<SpikeJiraResult | undefined> => {
      const id = view?.doc.sessionId;
      if (!id) return undefined;
      const result = await run(() => api.spikePublishJira(id, input));
      if (result?.success) setView(await api.spikeGet(id));
      return result;
    },
    [api, run, view?.doc.sessionId]
  );

  return { list, view, busy, saveState, open, create, close, reload, change, remove, report, refreshList, previewJira, publishJira };
}

export type SpikeController = ReturnType<typeof useSpike>;
