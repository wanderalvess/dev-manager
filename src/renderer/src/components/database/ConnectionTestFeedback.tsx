import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type { DbConnectionTestResult } from '../../../../shared/types';

export interface ConnectionTestFeedbackProps {
  testResult: DbConnectionTestResult | null;
  /** Já havia uma chave confirmada, e a do servidor agora é outra. */
  replacesKey?: boolean;
  onTrustSshHostKey?: (hostKey: string) => void;
}

export const ConnectionTestFeedback: React.FC<ConnectionTestFeedbackProps> = ({ testResult, replacesKey, onTrustSshHostKey }) => {
  if (!testResult) return null;

  return (
    <div
      className={`p-3 rounded-xl text-2xs border ${
        testResult.success
          ? 'bg-success/10 border-success/30 text-success'
          : 'bg-danger/10 border-danger/30 text-danger'
      }`}
    >
      <div className="flex items-center space-x-2 font-bold">
        {testResult.success ? (
          <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
        ) : (
          <AlertCircle className="w-4 h-4 text-danger shrink-0" />
        )}
        <span className="whitespace-pre-line select-text">{testResult.message}</span>
      </div>
      {testResult.sshHostKey && onTrustSshHostKey && (
        <button
          type="button"
          onClick={() => onTrustSshHostKey(testResult.sshHostKey!)}
          className="mt-2 ml-6 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
        >
          {replacesKey ? 'Conferi: trocar pela nova chave' : 'Conferi: confiar nesta chave'}
        </button>
      )}
      {testResult.version && (
        <p className="text-2xs font-mono opacity-80 mt-1 break-words" title={testResult.version}>
          {testResult.version}
        </p>
      )}
    </div>
  );
};
