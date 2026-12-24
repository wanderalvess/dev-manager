import React, { useState } from 'react';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import type { ImportOutcome } from '../../../utils/import/importRun';
import { SqlErrorPanel } from '../SqlErrorPanel';

interface ImportFailureProps {
  outcome: Extract<ImportOutcome, { status: 'failed' }>;
  connection: DatabaseConnectionConfig;
  /** INSERT da linha do arquivo, para copiar ou testar sozinho. */
  sqlOfLine: (line: number) => string;
}

/** Linhas que o banco recusou, com a explicação da escolhida ao lado. Nada foi gravado. */
export const ImportFailure: React.FC<ImportFailureProps> = ({ outcome, connection, sqlOfLine }) => {
  const { lines, error, more } = outcome;
  const [selected, setSelected] = useState(0);
  const current = lines[selected];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <p role="status" className="text-xs text-foreground">
        <strong>Nada foi gravado.</strong>{' '}
        {lines.length > 0 &&
          `O banco recusou ${lines.length === 1 ? '1 linha' : `${lines.length} linhas`}${more ? ', e a busca parou aí' : ''}. Corrija o arquivo e escolha de novo: a ligação das colunas é mantida.`}
      </p>
      {error && <SqlErrorPanel fallbackTitle="O banco não aceitou a importação" error={error} sql="" connection={connection} />}
      {current && (
        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <ul className="min-h-0 overflow-auto rounded-md border border-border text-xs">
            {lines.map((l, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-pressed={i === selected}
                  onClick={() => setSelected(i)}
                  className={`flex w-full gap-3 px-3 py-1.5 text-left cursor-pointer ${i === selected ? 'bg-primary/10 text-foreground' : 'text-foreground hover:bg-muted'}`}
                >
                  <span className="w-20 shrink-0 tabular-nums text-muted-foreground">Linha {l.line}</span>
                  <span className="min-w-0 truncate" title={l.message}>{l.message.split('\n')[0]}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="min-h-0 overflow-auto">
            <SqlErrorPanel key={selected} fallbackTitle={`O banco recusou a linha ${current.line}`} error={current.message} sql={sqlOfLine(current.line)} connection={connection} />
          </div>
        </div>
      )}
    </div>
  );
};
