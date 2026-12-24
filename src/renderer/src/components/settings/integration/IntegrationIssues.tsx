import React from 'react';
import { AlertTriangle } from 'lucide-react';

/** O que está errado no preenchimento de uma camada ou de um fluxo. */
export const IntegrationIssues: React.FC<{ issues: string[] }> = ({ issues }) =>
  issues.length === 0 ? null : (
    <ul className="space-y-1 text-xs text-danger" role="alert">
      {issues.map((issue) => (
        <li key={issue} className="flex items-start gap-1.5">
          <AlertTriangle className="mt-0.5 w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {issue}
        </li>
      ))}
    </ul>
  );
