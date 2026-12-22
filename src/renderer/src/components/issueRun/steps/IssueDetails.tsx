import React, { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { clipSegments, parseJiraMarkup } from '../../../../../shared/jiraMarkup';
import type { IssueRun } from '../../../../../shared/issueRun';

const COLLAPSED_LIMIT = 400;

/** Descrição (sem a marcação do Jira, com "ver mais") e subtarefas da issue; some em fluxos antigos que não guardaram esses dados. */
export const IssueDetails: React.FC<{ run: IssueRun }> = ({ run }) => {
  const [expanded, setExpanded] = useState(false);
  const segments = useMemo(() => parseJiraMarkup(run.issueDescription ?? ''), [run.issueDescription]);
  const subtasks = run.issueSubtasks ?? [];
  if (segments.length === 0 && subtasks.length === 0) return null;
  const short = clipSegments(segments, COLLAPSED_LIMIT);
  const shown = expanded ? segments : short.segments;

  return (
    <div className="mt-4 flex flex-col gap-4">
      {shown.length > 0 && (
        <div>
          <h3 className="text-xs font-medium text-muted-foreground mb-1.5">Descrição</h3>
          <p className="text-sm text-foreground whitespace-pre-wrap break-words">
            {shown.map((s, i) =>
              s.style === 'bold' ? (
                <strong key={i} className="font-semibold">{s.text}</strong>
              ) : s.style === 'code' ? (
                <code key={i} className="px-1 rounded bg-muted font-mono text-xs">{s.text}</code>
              ) : (
                s.text
              )
            )}
          </p>
          {short.clipped && (
            <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 text-xs font-semibold text-primary hover:underline cursor-pointer">
              {expanded ? 'ver menos' : 'ver mais'}
            </button>
          )}
        </div>
      )}
      {subtasks.length > 0 && (
        <div>
          <h3 className="text-xs font-medium text-muted-foreground mb-1.5">Subtarefas ({subtasks.length})</h3>
          <ul className="flex flex-col divide-y divide-border rounded-[10px] border border-border">
            {subtasks.map((sub) => (
              <li key={sub.key} className="flex items-center gap-3 px-3 py-2">
                <span className="font-mono text-xs font-semibold text-primary">{sub.key}</span>
                <span className="flex-1 min-w-0 truncate text-sm text-foreground" title={sub.summary}>
                  {sub.summary || 'Sem título'}
                </span>
                {sub.status && <span className="px-2 py-0.5 rounded-full bg-muted text-xs font-medium text-muted-foreground">{sub.status}</span>}
                {sub.url && (
                  <button
                    type="button"
                    onClick={() => void window.electronAPI.openExternal(sub.url as string)}
                    aria-label={`Abrir ${sub.key} no Jira`}
                    title="Abrir no Jira"
                    className="inline-flex items-center justify-center w-7 h-7 rounded-[8px] border border-border bg-card text-foreground hover:bg-muted cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
