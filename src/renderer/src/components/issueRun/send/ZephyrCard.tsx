import React from 'react';
import { RotateCw } from 'lucide-react';
import { canRetryPrints, zephyrNeedsResend } from '../../../../../shared/issueRun';
import type { IssueRun, IssueRunSendPreview } from '../../../../../shared/issueRun';
import { caseSendText, destinationState, joinCount } from '../../../utils/issueRunSend';
import { ErrorBlock, SEND_BTN, StatusChip } from './sendUi';

export const ZephyrCard: React.FC<{ run: IssueRun; preview: IssueRunSendPreview; busy: boolean; onResend: () => void }> = ({ run, preview, busy, onResend }) => {
  const { zephyr } = run;
  const needsResend = zephyrNeedsResend(zephyr);
  // Envio antigo ficou como "sent" mesmo faltando print que dá para reenviar.
  const status = zephyr.status === 'sent' && needsResend ? 'partial' : zephyr.status;
  const state = destinationState(status, zephyr.at, !preview.canSend);
  const prints = preview.cases.reduce((n, c) => n + c.prints, 0);
  const onlyPrints = needsResend && zephyr.cases.length === preview.cases.length && zephyr.cases.every((c) => c.status === 'sent') && zephyr.cases.some(canRetryPrints);
  const sentByKey = new Map(zephyr.cases.map((c) => [c.caseKey, c]));
  return (
    <section aria-labelledby="send-zephyr" className="rounded-[12px] border border-border bg-card p-4 space-y-3">
      <header className="flex items-center justify-between gap-3">
        <h3 id="send-zephyr" className="text-sm font-semibold text-foreground">
          Zephyr{run.cycleKey ? <span className="ml-2 font-mono text-xs text-muted-foreground">{run.cycleKey}</span> : null}
        </h3>
        <StatusChip tone={state.tone} label={state.label} />
      </header>
      <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-0.5">
        <li>{joinCount(preview.cases.length, 'resultado', 'resultados')}, um por caso, com o status e o comentário de cada passo</li>
        <li>{joinCount(prints, 'print anexado', 'prints anexados')} às execuções</li>
        <li>Bugs vinculados, quando houver</li>
      </ul>
      {zephyr.cases.length > 0 && (
        <ul className="divide-y divide-border rounded-[10px] border border-border text-sm">
          {preview.cases.map((c) => {
            const s = sentByKey.get(c.caseKey);
            if (!s) return null;
            return (
              <li key={c.caseKey} className={`px-3 py-2 ${s.status === 'failed' ? 'space-y-1' : 'flex items-center justify-between gap-3'}`}>
                <span className="block shrink-0">
                  <span className="font-mono text-xs text-muted-foreground mr-2">{c.caseKey}</span>
                  {s.resultStatus ?? (s.status === 'failed' ? 'Não gravado' : '')}
                </span>
                <span className={`block text-xs break-words ${s.status === 'failed' ? '' : 'text-right'} ${s.status === 'failed' || s.attachFailed > 0 ? 'text-danger' : 'text-muted-foreground'}`}>{caseSendText(s)}</span>
              </li>
            );
          })}
        </ul>
      )}
      {zephyr.error && <ErrorBlock message={zephyr.error} />}
      {needsResend && (
        <button type="button" className={SEND_BTN} disabled={busy} onClick={onResend}>
          <RotateCw className="w-3.5 h-3.5" /> {onlyPrints ? 'Reenviar os prints que faltaram' : 'Reenviar só o Zephyr'}
        </button>
      )}
    </section>
  );
};
