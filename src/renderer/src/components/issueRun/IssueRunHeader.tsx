import React from 'react';
import { X } from 'lucide-react';
import type { IssueRun } from '../../../../shared/issueRun';

/** Cabeçalho da página: trilha de navegação, título e, com fluxo aberto, o chip da issue e o botão de sair. */
export const IssueRunHeader: React.FC<{ run: IssueRun | null; onLeave: () => void }> = ({ run, onLeave }) => (
  <header className="shrink-0 px-8 pt-6 pb-4 flex items-end justify-between gap-6">
    <div className="shrink-0">
      <div className="text-xs font-medium text-muted-foreground">Qualidade</div>
      <h1 className="text-2xl font-semibold text-foreground whitespace-nowrap">Testar pela issue</h1>
    </div>
    {run ? (
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-mono text-sm font-semibold text-primary shrink-0">{run.issueKey}</span>
        {run.issueType && <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-muted text-xs font-medium text-muted-foreground">{run.issueType}</span>}
        {run.issueStatus && <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-warning/15 text-xs font-medium text-warning">{run.issueStatus}</span>}
        {run.issueSummary && (
          <span className="truncate text-sm text-foreground" title={run.issueSummary}>
            {run.issueSummary}
          </span>
        )}
        <button
          type="button"
          onClick={onLeave}
          title="Sair deste teste (fica na lista para retomar)"
          aria-label="Sair deste teste"
          className="shrink-0 ml-1 h-8 px-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-muted-foreground flex items-center gap-1 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" /> Sair
        </button>
      </div>
    ) : (
      <p className="text-sm text-muted-foreground">Informe a issue da tarefa que você vai testar.</p>
    )}
  </header>
);
