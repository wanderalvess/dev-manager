import React, { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ImportPlan } from '../../../utils/import/importPlan';

const PREVIEW_ROWS = 50;

/** Os problemas do arquivo e as primeiras linhas, com os valores como vão para o banco. */
export const ImportPreview: React.FC<{ plan: ImportPlan }> = ({ plan }) => {
  const bad = useMemo(() => new Map(plan.problems.map((p) => [`${p.line} ${p.column}`, p])), [plan]);
  const rows = plan.rows.slice(0, PREVIEW_ROWS);
  const fromFile = plan.columns.filter((c) => c.expression === undefined);
  const constants = plan.columns.filter((c) => c.expression !== undefined);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {plan.problemCount > 0 && (
        <section role="alert" className="flex max-h-[45%] shrink-0 flex-col rounded-md border border-danger/30 bg-danger/5 text-xs text-foreground select-text">
          <h3 className="px-3 py-2 font-semibold">
            {plan.problemCount === 1 ? '1 valor não serve' : `${plan.problemCount.toLocaleString('pt-BR')} valores não servem`} para a coluna escolhida
          </h3>
          <ul className="min-h-0 overflow-auto px-3 pb-2">
            {plan.problems.map((p, i) => (
              <li key={i} className="flex gap-3 py-0.5">
                <span className="w-20 shrink-0 tabular-nums text-muted-foreground">Linha {p.line}</span>
                <span className="w-40 shrink-0 truncate font-mono" title={p.column}>{p.column}</span>
                <span className="w-32 shrink-0 truncate font-mono" title={p.value}>{p.value}</span>
                <span className="min-w-0">{p.message}</span>
              </li>
            ))}
          </ul>
          {plan.problemCount > plan.problems.length && <p className="px-3 pb-2 text-muted-foreground">Mostrando os {plan.problems.length} primeiros.</p>}
        </section>
      )}
      {plan.rounded.length > 0 && (
        <p className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground select-text">
          <AlertTriangle className="mt-0.5 w-3.5 h-3.5 shrink-0 text-warning" />
          <span>O arquivo tem mais casas decimais do que cabem em {plan.rounded.join(', ')}. O banco arredonda ao gravar.</span>
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border">
        <table className="w-max min-w-full text-xs select-text">
          <thead className="sticky top-0 bg-muted text-left">
            <tr>
              <th scope="col" className="px-2 py-1.5 font-medium text-muted-foreground">Linha</th>
              {[...fromFile, ...constants].map((c) => (
                <th key={c.name} scope="col" title={c.type} className="px-2 py-1.5 font-mono font-semibold text-foreground">{c.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.line} className="border-t border-border">
                <td className="px-2 py-1 tabular-nums text-muted-foreground">{row.line}</td>
                {fromFile.map((c, i) => {
                  const problem = bad.get(`${row.line} ${c.name}`);
                  const value = problem ? problem.value : row.values[i];
                  return (
                    <td key={c.name} title={problem?.message ?? value ?? undefined} className={`max-w-72 truncate px-2 py-1 font-mono ${problem ? 'bg-danger/15 text-danger' : 'text-foreground'}`}>
                      {value ?? <span className="text-muted-foreground">NULL</span>}
                    </td>
                  );
                })}
                {constants.map((c) => (
                  <td key={c.name} className="max-w-72 truncate px-2 py-1 font-mono text-muted-foreground" title="Valor fixo">{c.expression}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {plan.rows.length > PREVIEW_ROWS && (
        <p className="shrink-0 text-xs text-muted-foreground">Mostrando as {PREVIEW_ROWS} primeiras de {plan.rows.length.toLocaleString('pt-BR')} linhas. A conferência vale para todas.</p>
      )}
    </div>
  );
};
