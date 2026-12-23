import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { SpecIssue } from '../../../utils/swagger/specTypes';

export const SpecIssues: React.FC<{ issues: SpecIssue[]; onReveal: (line: number) => void }> = ({ issues, onReveal }) => {
  if (!issues.length) {
    return (
      <p className="flex items-center gap-1.5 border-t border-border px-3 py-1.5 text-xs text-muted-foreground">
        <CheckCircle2 className="w-3.5 h-3.5 text-success" />
        Nenhum problema encontrado.
      </p>
    );
  }
  return (
    <ul role="alert" className="max-h-40 shrink-0 overflow-auto border-t border-border">
      {issues.map((issue, index) => (
        <li key={index}>
          <button
            type="button"
            disabled={!issue.line}
            onClick={() => issue.line && onReveal(issue.line)}
            className="flex w-full items-start gap-1.5 px-3 py-1 text-left text-xs cursor-pointer hover:bg-muted/50 disabled:cursor-default"
          >
            {issue.severity === 'error' ? (
              <AlertCircle className="mt-0.5 w-3.5 h-3.5 shrink-0 text-danger" aria-label="Erro" />
            ) : (
              <AlertTriangle className="mt-0.5 w-3.5 h-3.5 shrink-0 text-warning" aria-label="Aviso" />
            )}
            <span className="text-foreground">
              {issue.line && <span className="font-mono text-muted-foreground">linha {issue.line}: </span>}
              {issue.message}
              {issue.path && <span className="ml-1 font-mono text-muted-foreground">({issue.path})</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
};
