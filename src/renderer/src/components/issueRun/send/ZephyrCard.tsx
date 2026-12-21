import React from 'react';
import { RotateCw } from 'lucide-react';
import type { IssueRun, IssueRunSendPreview } from '../../../../../shared/issueRun';
import { caseSendText, destinationState, joinCount } from '../../../utils/issueRunSend';
import { ErrorBlock, SEND_BTN, StatusChip } from './sendUi';

export const ZephyrCard: React.FC<{ run: IssueRun; preview: IssueRunSendPreview; busy: boolean; onResend: () => void }> = ({ run, preview, busy, onResend }) => {
  const { zephyr } = run;
  const state = destinationState(zephyr.status, zephyr.at);
  const prints = preview.cases.reduce((n, c) => n + c.prints, 0);
  const needsResend = zephyr.status === 'failed' || zephyr.status === 'partial';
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
              <li key={c.caseKey} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0 truncate">
                  <span className="font-mono text-xs text-muted-foreground mr-2">{c.caseKey}</span>
                  {s.resultStatus ?? (s.status === 'failed' ? 'Não gravado' : '')}
                </span>
                <span className={`text-xs text-right ${s.status === 'failed' || s.attachFailed > 0 ? 'text-danger' : 'text-muted-foreground'}`}>{caseSendText(s)}</span>
              </li>
            );
          })}
        </ul>
      )}
      {zephyr.error && <ErrorBlock message={zephyr.error} />}
      {needsResend && (
        <button type="button" className={SEND_BTN} disabled={busy} onClick={onResend}>
          <RotateCw className="w-3.5 h-3.5" /> Reenviar só o Zephyr
        </button>
      )}
    </section>
  );
};
