import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { TableImportState } from '../../../hooks/database/useTableImport';
import { importableColumns } from '../../../utils/import/importPlan';
import { isEmptyCell } from '../../../utils/import/sheet';
import { isRequiredColumn } from '../../../utils/recordForm';

const FIELD = 'w-full min-w-0 rounded-md border bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary';

/** Colunas do arquivo e onde cada uma entra; embaixo, as da tabela que ficaram de fora. */
export const ImportMapping: React.FC<{ state: TableImportState }> = ({ state }) => {
  const { data, targets, columns, outside, fixed, fixedProblems } = state;
  const [showAll, setShowAll] = useState(false);
  if (!data) return null;

  const options = importableColumns(columns);
  const required = outside.filter(isRequiredColumn);
  // Uma opcional já preenchida continua à vista ao recolher a lista
  const shown = showAll ? outside : outside.filter((c) => isRequiredColumn(c) || fixed[c.name]);
  const hiddenCount = outside.length - shown.length;
  const sample = (index: number): string => {
    const row = data.rows.find((r) => !isEmptyCell(r.cells[index]));
    return row ? String(row.cells[index]) : '';
  };

  return (
    <div className="space-y-4">
      {!state.isComplete && (
        <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Lendo comentários e valores padrão da tabela para completar a ligação...
        </p>
      )}
      <table className="w-full table-fixed text-xs">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th scope="col" className="w-[30%] pb-1.5 pr-2 font-medium">No arquivo</th>
            <th scope="col" className="w-[28%] pb-1.5 pr-2 font-medium">Exemplo</th>
            <th scope="col" className="pb-1.5 font-medium">Entra na coluna</th>
          </tr>
        </thead>
        <tbody>
          {data.headers.map((header, i) => (
            <tr key={i}>
              <td className={`truncate py-1 pr-2 font-medium ${targets[i] ? 'text-foreground' : 'text-muted-foreground'}`} title={header}>{header}</td>
              <td className="truncate py-1 pr-2 text-muted-foreground" title={sample(i)}>{sample(i)}</td>
              <td className="py-1">
                <select
                  value={targets[i] ?? ''}
                  onChange={(e) => state.setTarget(i, e.target.value || null)}
                  aria-label={`Coluna da tabela para ${header}`}
                  className={`${FIELD} cursor-pointer ${targets[i] ? 'border-input font-mono' : 'border-dashed border-border text-muted-foreground'}`}
                >
                  <option value="">Não importar</option>
                  {options.map((c) => (
                    <option key={c.name} value={c.name} title={c.comment}>
                      {c.name} · {c.type}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {outside.length > 0 && (
        <section aria-label="Colunas fora do arquivo" className="space-y-2 border-t border-border pt-3">
          <h3 className="text-xs font-semibold text-foreground">Fora do arquivo</h3>
          <p className="text-xs text-muted-foreground">
            {required.length > 0
              ? 'As obrigatórias abaixo não vêm do arquivo. Informe um valor para todas as linhas, ou deixe em branco se uma trigger preenche.'
              : 'Nenhuma obrigatória ficou de fora. Dá para informar um valor igual para todas as linhas.'}
          </p>
          {shown.map((c) => (
            <div key={c.name} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-start gap-x-2 text-xs">
              <span className="min-w-0 py-1">
                <span className="block truncate font-mono text-foreground" title={c.comment ?? c.name}>
                  {c.name}
                  {isRequiredColumn(c) && <span className="text-danger" aria-label="obrigatória"> *</span>}
                </span>
                <span className="block truncate text-2xs text-muted-foreground">{c.type}</span>
              </span>
              <span className="min-w-0">
                <input
                  type="text"
                  value={fixed[c.name] ?? ''}
                  onChange={(e) => state.setFixed(c.name, e.target.value)}
                  placeholder="valor ou =SYSDATE"
                  aria-label={`Valor fixo de ${c.name}`}
                  aria-invalid={!!fixedProblems[c.name]}
                  className={`${FIELD} font-mono ${fixedProblems[c.name] ? 'border-danger' : 'border-input'}`}
                />
                {fixedProblems[c.name] && <span className="text-2xs text-danger">{fixedProblems[c.name]}</span>}
              </span>
            </div>
          ))}
          {(hiddenCount > 0 || showAll) && (
            <button type="button" onClick={() => setShowAll(!showAll)} className="text-xs font-medium text-primary hover:underline cursor-pointer">
              {showAll ? 'Mostrar só as obrigatórias' : `Mostrar as outras ${hiddenCount}`}
            </button>
          )}
        </section>
      )}
    </div>
  );
};
