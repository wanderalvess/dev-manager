import { useCallback, useEffect, useRef, useState } from 'react';
import type { IssueRun, IssueRunSendPreview } from '../../../../shared/issueRun';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';
import { sendErrorText } from '../../utils/issueRunSend';

export type SendTarget = 'both' | 'zephyr' | 'jira';

/** Preview e envio da etapa 5. Nada é gravado fora do Hub sem passar por `send` (e, no envio completo, pela confirmação). */
export function useIssueRunSend(run: IssueRun, onRunChange: (run: IssueRun) => void) {
  const [preview, setPreview] = useState<IssueRunSendPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState<SendTarget | null>(null);
  const [error, setError] = useState('');
  const alive = useRef(true);
  const loadSeq = useRef(0);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const loadPreview = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    try {
      const next = await window.electronAPI.issueRunSendPreview(run.id);
      if (alive.current && seq === loadSeq.current) {
        setPreview(next);
        setError('');
      }
    } catch (err) {
      if (alive.current && seq === loadSeq.current) setError(sendErrorText(err));
    } finally {
      if (alive.current && seq === loadSeq.current) setLoading(false);
    }
  }, [run.id]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  const send = useCallback(
    async (target: SendTarget) => {
      if (sending) return;
      if (target === 'both') {
        const ok = await requestConfirm({
          title: 'Enviar para o Zephyr e o Jira?',
          message:
            `Isto grava resultados no ciclo ${run.cycleKey ?? 'do Zephyr'} (um resultado por caso, com os prints anexados) e publica um comentário com anexos na issue ${run.issueKey}.\n` +
            'Essas gravações acontecem fora do Hub, em sistemas compartilhados com o time.',
          confirmLabel: 'Enviar',
          tone: 'warning'
        });
        if (!ok) return;
      }
      setSending(target);
      setError('');
      try {
        const next = await window.electronAPI.issueRunSend(run.id, { confirmed: true, zephyr: target !== 'jira', jira: target !== 'zephyr' });
        if (!alive.current) return;
        onRunChange(next);
        const failed = next.zephyr.status === 'failed' || next.jira.status === 'failed' || next.zephyr.status === 'partial' || next.jira.status === 'partial';
        showToast(failed ? 'Envio concluído com pendências. Veja os detalhes na tela.' : 'Resultados enviados.', failed ? 'info' : 'success');
      } catch (err) {
        if (alive.current) setError(sendErrorText(err));
      } finally {
        if (alive.current) {
          setSending(null);
          void loadPreview();
        }
      }
    },
    [sending, run.id, run.cycleKey, run.issueKey, onRunChange, loadPreview]
  );

  return { preview, loading, sending, error, reload: loadPreview, send };
}
