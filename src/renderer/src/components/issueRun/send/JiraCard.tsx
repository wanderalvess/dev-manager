import React from 'react';
import { Paperclip, RotateCw } from 'lucide-react';
import type { IssueRun, IssueRunSendPreview } from '../../../../../shared/issueRun';
import { destinationState } from '../../../utils/issueRunSend';
import { ErrorBlock, SEND_BTN, StatusChip } from './sendUi';

export const JiraCard: React.FC<{ run: IssueRun; preview: IssueRunSendPreview; busy: boolean; onResend: () => void }> = ({ run, preview, busy, onResend }) => {
  const { jira } = run;
  const state = destinationState(jira.status, jira.at, !preview.canSend);
  const needsResend = jira.status === 'failed' || jira.status === 'partial';
  // Depois de enviado, a lista é o que de fato subiu; antes, o que vai subir.
  const attachments = jira.attached.length > 0 ? jira.attached : preview.jiraAttachments;
  return (
    <section aria-labelledby="send-jira" className="rounded-[12px] border border-border bg-card p-4 space-y-3">
      <header className="flex items-center justify-between gap-3">
        <h3 id="send-jira" className="text-sm font-semibold text-foreground">
          Jira<span className="ml-2 font-mono text-xs text-muted-foreground">{run.issueKey}</span>
        </h3>
        <StatusChip tone={state.tone} label={state.label} />
      </header>
      <div className="space-y-1.5">
        <div className="text-xs font-medium text-muted-foreground">
          {jira.commentPosted ? 'Comentário publicado na issue' : 'Comentário que vai para a issue'}
        </div>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-[10px] border border-border bg-muted/40 p-3 text-xs font-mono text-foreground select-text">
          {(jira.commentPosted && jira.comment) || preview.jiraComment}
        </pre>
      </div>
      <div className="space-y-1.5">
        <div className="text-xs font-medium text-muted-foreground">{jira.attached.length > 0 ? 'Anexos enviados' : 'Anexos'}</div>
        {attachments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum anexo.</p>
        ) : (
          <ul className="text-sm space-y-1">
            {attachments.map((name) => (
              <li key={name} className="flex items-center gap-2">
                <Paperclip className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                <span className="font-mono text-xs break-all">{name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {jira.error && <ErrorBlock message={jira.error} />}
      {needsResend && (
        <button type="button" className={SEND_BTN} disabled={busy} onClick={onResend}>
          <RotateCw className="w-3.5 h-3.5" /> Reenviar só o Jira
        </button>
      )}
    </section>
  );
};
