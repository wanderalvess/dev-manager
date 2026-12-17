import { useCallback, useEffect, useState } from 'react';
import type { FeedbackInput, FeedbackState, FeedbackSubmitResult } from '../../../../shared/types';

const EMPTY: FeedbackState = { entries: [], webhookName: null };

/** Estado da tela de feedback: o que já foi enviado, o webhook configurado e as ações de enviar e apagar. */
export function useFeedback(active: boolean) {
  const [state, setState] = useState<FeedbackState>(EMPTY);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setState(await window.electronAPI.getFeedbackState());
    } catch {
      setState(EMPTY);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (active) void reload();
  }, [active, reload]);

  const submit = useCallback(
    async (input: FeedbackInput): Promise<FeedbackSubmitResult> => {
      const result = await window.electronAPI.submitFeedback(input);
      await reload();
      return result;
    },
    [reload]
  );

  const remove = useCallback(
    async (id: string) => {
      await window.electronAPI.removeFeedback(id);
      await reload();
    },
    [reload]
  );

  const clear = useCallback(async () => {
    await window.electronAPI.clearFeedback();
    await reload();
  }, [reload]);

  return { ...state, loading, submit, remove, clear };
}
