import React from 'react';
import { AlertCircle, Check, Copy, Lightbulb, Plus, RotateCw } from 'lucide-react';
import type { DatabaseConnectionConfig } from '../../../../shared/types';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { useSqlErrorHelp } from '../../hooks/database/useSqlErrorHelp';
import { SqlSnippetBox } from './SqlSnippetBox';

interface SqlErrorPanelProps {
  /** Título quando o erro não é conhecido. */
  fallbackTitle: string;
  error: string;
  /** Comando que falhou, com os parâmetros já no lugar. */
  sql: string;
  connection: DatabaseConnectionConfig | null;
  /** Abre e executa uma consulta da ajuda em outra aba, sem mexer no comando que falhou. */
  onRunSql?: (sql: string) => void;
  /** Abre o formulário para cadastrar o registro que falta em outra tabela. */
  onInsertInto?: (table: string, values: Record<string, string>) => void;
  className?: string;
}

/** Erro do banco: o texto original (selecionável e com botão de copiar) ao lado do que ele quer dizer e como resolver. */
export const SqlErrorPanel: React.FC<SqlErrorPanelProps> = ({ fallbackTitle, error, sql, connection, onRunSql, onInsertInto, className = '' }) => {
  const { copy, copiedKey } = useCopyToClipboard();
  const { help, isLooking } = useSqlErrorHelp(error, sql, connection);
  const insertInto = help?.insertInto;

  const copyButton = (key: string, label: string, text: string) => (
    <button
      type="button"
      onClick={() => copy(text, key)}
      className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground transition-colors cursor-pointer"
    >
      {copiedKey === key ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
      {copiedKey === key ? 'Copiado' : label}
    </button>
  );

  return (
    <section role="alert" className={`rounded-xl border border-danger/30 bg-danger/5 p-4 text-xs text-foreground select-text ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h3 className="flex items-start gap-2 min-w-0 text-sm font-semibold">
          <AlertCircle className="w-4 h-4 mt-0.5 text-danger shrink-0" />
          <span className="wrap-break-word min-w-0">{help?.title ?? fallbackTitle}</span>
        </h3>
        <div className="flex flex-wrap items-center gap-2 select-none">
          {copyButton('error', 'Copiar erro', error)}
          {sql && copyButton('error-sql', 'Copiar erro e SQL', `${error}\n\n${sql}`)}
        </div>
      </div>

      <div className={`mt-3 grid gap-4 ${help ? 'lg:grid-cols-2' : ''}`}>
        <pre className="self-start max-h-60 overflow-auto rounded-lg border border-border bg-card p-3 font-mono text-xs text-danger whitespace-pre-wrap wrap-break-word cursor-text">
          {error}
        </pre>

        {help && (
          <div className="space-y-3 min-w-0">
            <div>
              <p className="flex items-center gap-1.5 font-semibold">
                <Lightbulb className="w-3.5 h-3.5 text-warning" />
                Como resolver
                {isLooking && (
                  <span className="flex items-center gap-1 font-normal text-2xs text-muted-foreground">
                    <RotateCw className="w-3 h-3 animate-spin" /> consultando a tabela no banco...
                  </span>
                )}
              </p>
              <ol className="mt-1.5 list-decimal pl-5 space-y-1 leading-relaxed">
                {help.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>

            {insertInto && onInsertInto && (
              <button
                type="button"
                onClick={() => onInsertInto(insertInto.table, insertInto.values)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Cadastrar em {insertInto.table}
              </button>
            )}

            {help.snippets.map((s) => (
              <SqlSnippetBox key={s.label} label={s.label} code={s.code} onRun={onRunSql && /^SELECT\b/i.test(s.code) ? () => onRunSql(s.code) : undefined} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
