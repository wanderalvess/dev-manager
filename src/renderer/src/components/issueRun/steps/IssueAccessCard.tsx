import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, CircleSlash, Loader2, RefreshCw, XCircle } from 'lucide-react';
import type { IssueRunAccessCheck, IssueRunAccessId, IssueRunAccessStatus } from '../../../../../shared/issueRunAccess';
import { errorText } from '../../../utils/issueRunView';

const NAMES: Record<IssueRunAccessId, string> = { jira: 'Jira', zephyr: 'Zephyr', azure: 'Azure DevOps' };

const MARKS: Record<IssueRunAccessStatus, { Icon: typeof CheckCircle2; className: string; label: string }> = {
  ok: { Icon: CheckCircle2, className: 'text-success', label: 'ok' },
  fail: { Icon: XCircle, className: 'text-danger', label: 'com problema' },
  missing: { Icon: CircleSlash, className: 'text-warning', label: 'não configurado' }
};

/** Confere os tokens já na etapa Issue, para o QA não descobrir um vencido só na hora de enviar. Não trava o fluxo. */
export const IssueAccessCard: React.FC<{ runId: string }> = ({ runId }) => {
  const [checks, setChecks] = useState<IssueRunAccessCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const mine = ++request.current;
    setLoading(true);
    setError(null);
    try {
      const result = await window.electronAPI.issueRunCheckAccess(runId);
      if (mine === request.current) setChecks(result);
    } catch (err) {
      if (mine === request.current) setError(errorText(err));
    } finally {
      if (mine === request.current) setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    const sequence = request;
    void load();
    return () => {
      sequence.current++;
    };
  }, [load]);

  return (
    <section className="rounded-2xl border border-border bg-card p-5" aria-labelledby="issue-run-access">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 id="issue-run-access" className="text-base font-semibold text-foreground">
          Acessos
        </h2>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted cursor-pointer disabled:opacity-50 disabled:cursor-default"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          {loading ? 'Conferindo...' : 'Conferir de novo'}
        </button>
      </div>
      {error && <p className="text-xs text-danger">Não consegui conferir os acessos: {error}</p>}
      <ul className="flex flex-col gap-3" aria-live="polite">
        {checks.map((c) => {
          const { Icon, className, label } = MARKS[c.status];
          return (
            <li key={c.id} className="flex items-start gap-2.5">
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${className}`} aria-label={label} />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">{NAMES[c.id]}</div>
                <div className="text-xs text-muted-foreground break-words">{c.message}</div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
