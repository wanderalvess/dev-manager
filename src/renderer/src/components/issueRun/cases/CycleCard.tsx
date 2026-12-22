import React, { useEffect, useState } from 'react';
import { Loader2, RefreshCw, AlertTriangle } from 'lucide-react';
import type { IssueRun } from '../../../../../shared/issueRun';
import { casesOutsideCycle } from '../../../utils/issueRunView';

/** Coluna lateral da etapa Casos: ciclo do Zephyr, aviso dos casos fora dele e o que acontece ao iniciar. */
export const CycleCard: React.FC<{
  run: IssueRun;
  busy: boolean;
  onSaveCycle: (cycleKey: string) => void;
  onRefresh: () => void;
}> = ({ run, busy, onSaveCycle, onRefresh }) => {
  const [cycle, setCycle] = useState(run.cycleKey ?? '');
  useEffect(() => setCycle(run.cycleKey ?? ''), [run.cycleKey]);
  const outside = casesOutsideCycle(run);

  const commit = () => {
    const value = cycle.trim().toUpperCase();
    if (value && value !== run.cycleKey) onSaveCycle(value);
  };

  return (
    <div className="flex flex-col gap-4 self-start">
      <section className="rounded-2xl border border-border bg-card p-5">
        <label htmlFor="issue-run-cycle" className="block text-xs font-medium text-muted-foreground mb-2">
          Ciclo de teste que recebe os resultados
        </label>
        <div className="flex gap-2">
          <input
            id="issue-run-cycle"
            value={cycle}
            onChange={(e) => setCycle(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
            placeholder="PROJ-C123"
            className="flex-1 min-w-0 h-10 px-3 rounded-[10px] border border-border bg-background font-mono text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          <button
            type="button"
            onClick={onRefresh}
            disabled={busy}
            title="Atualizar lista"
            aria-label="Atualizar lista de casos"
            className="h-10 w-10 shrink-0 rounded-[10px] border border-border bg-card hover:bg-muted text-muted-foreground flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          </button>
        </div>
        {run.cycleName && <p className="mt-2 text-xs text-muted-foreground">{run.cycleName}</p>}
        {run.cycleError && <p className="mt-2 text-xs text-danger">{run.cycleError}</p>}
        {!run.cycleKey && <p className="mt-2 text-xs text-muted-foreground">Informe o ciclo para o Hub conferir se os casos estão nele.</p>}
      </section>

      {outside.length > 0 && (
        <section role="alert" className="rounded-2xl border border-warning/40 bg-warning/10 p-4 flex gap-3">
          <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-warning" aria-hidden />
          <div className="text-sm text-foreground">
            <p className="font-semibold text-warning">
              {outside.length === 1 ? '1 caso marcado não está' : `${outside.length} casos marcados não estão`} no ciclo {run.cycleKey}
            </p>
            <p className="my-1 font-mono text-xs break-words">{outside.map((c) => c.key).join(', ')}</p>
            <p>O Zephyr recusa resultado de caso fora do ciclo. Desmarque, ou inclua no ciclo pelo Zephyr e use &quot;Atualizar lista&quot;.</p>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card p-5">
        <h3 className="text-xs font-medium text-muted-foreground mb-2">Ao iniciar</h3>
        <p className="text-sm text-foreground">O Hub cria uma evidência por caso, com os passos, os dados de teste e o resultado esperado que estão no Zephyr.</p>
      </section>
    </div>
  );
};
