import React from 'react';
import { Check, Copy } from 'lucide-react';
import type { TestCompleteConnection } from '../../../../../shared/testCompleteProjectTypes';
import type { TestCompleteStepQuery } from '../../../../../shared/testCompleteStepTypes';
import type { CheckState } from '../../../hooks/testcomplete/useTestCompleteCheck';
import { useCopyToClipboard } from '../../../hooks/useCopyToClipboard';
import { conditionText, fillText } from '../../../utils/testCompleteStepText';
import { formatSql } from '../../../utils/testCompleteStepView';
import { BUTTON_CLASS, LONG_TEXT_CLASS } from '../Section';
import { CheckRun } from './CheckRun';

const SqlBox: React.FC<{ title: string; hint?: string; sql: string }> = ({ title, hint, sql }) => {
  const { copy, copiedKey } = useCopyToClipboard();
  return (
    <div className="min-w-0 rounded-lg border border-border">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-border">
        <span className="text-xs font-medium text-foreground">
          {title}
          {hint && <span className="font-normal text-muted-foreground"> {hint}</span>}
        </span>
        <button type="button" onClick={() => copy(sql)} className={BUTTON_CLASS}>
          {copiedKey ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />} {copiedKey ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <pre className={`p-3 text-2xs leading-relaxed font-mono text-foreground whitespace-pre-wrap ${LONG_TEXT_CLASS}`}>{sql}</pre>
    </div>
  );
};

interface Props {
  query: TestCompleteStepQuery;
  connections: TestCompleteConnection[];
  values: ReadonlyMap<string, string>;
  /** Só nas conferências: os outros comandos são para copiar. */
  check: CheckState | null;
}

export const QueryBlock: React.FC<Props> = ({ query, connections, values, check }) => {
  const connection = connections.find((c) => c.name.toLowerCase() === query.connection.toLowerCase());
  const sql = formatSql(fillText(query.sql, values));
  const condition = conditionText(query.conditions);
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Banco: <strong className="text-foreground">{query.connection}</strong>
        {connection?.database && ` (${connection.database}${connection.user ? `, usuário ${connection.user}` : ''})`}
        {condition && <span className="text-warning"> ({condition})</span>}
      </p>
      {query.changesData ? (
        <div className="grid gap-2 2xl:grid-cols-2 items-start">
          {query.previewSql ? (
            <SqlBox title="Confira antes e anote o resultado" sql={formatSql(fillText(query.previewSql, values))} />
          ) : (
            <p className="text-xs text-muted-foreground">Não há como montar o SELECT do valor atual deste comando. Anote-o antes de rodar.</p>
          )}
          <SqlBox title="Comando que a automação executa" hint="(só para copiar: o Hub não executa)" sql={sql} />
        </div>
      ) : (
        <SqlBox title="Consulta" sql={sql} />
      )}
      {check && <CheckRun state={check} />}
    </div>
  );
};
