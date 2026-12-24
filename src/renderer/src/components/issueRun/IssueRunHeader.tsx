import React from 'react';
import { X } from 'lucide-react';
import type { IssueRun } from '../../../../shared/issueRun';
import { UI_BUTTON_CLASS } from '../ui/LoadState';
import { PageHeader } from '../ui/PageHeader';

/** Cabeçalho da página; com fluxo aberto, mostra a issue em teste e o botão de sair. */
export const IssueRunHeader: React.FC<{ run: IssueRun | null; onLeave: () => void }> = ({ run, onLeave }) => (
  <PageHeader
    page="issue-run"
    description={run ? run.issueSummary : 'Da issue do Jira ao envio dos resultados, etapa por etapa'}
    actions={
      run && (
        <>
          <span className="font-mono text-sm font-semibold text-primary">{run.issueKey}</span>
          {run.issueType && <span className="px-2.5 py-0.5 rounded-full bg-muted text-xs font-medium text-muted-foreground">{run.issueType}</span>}
          {run.issueStatus && <span className="px-2.5 py-0.5 rounded-full bg-warning/15 text-xs font-medium text-warning">{run.issueStatus}</span>}
          <button type="button" onClick={onLeave} title="Sair deste teste (fica na lista para retomar)" aria-label="Sair deste teste" className={UI_BUTTON_CLASS}>
            <X className="w-3.5 h-3.5" /> Sair
          </button>
        </>
      )
    }
  />
);
