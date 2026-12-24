import React from 'react';
import { Terminal, CheckCircle2, Plus, RotateCw } from 'lucide-react';
import type { DatabaseConnectionConfig, QueryResult } from '../../../../../shared/types';
import { SqlErrorPanel } from '../SqlErrorPanel';
import { EmptyResultNotice } from './EmptyResultNotice';

interface ResultsGridStatesProps {
  queryResult: QueryResult | null;
  isExecuting: boolean;
  /** Tabela do SELECT de tabela única e conexão da aba; habilitam a estimativa de linhas no resultado vazio. */
  tableName?: string | null;
  connection?: DatabaseConnectionConfig | null;
  /** Comando que gerou o resultado, para explicar o erro com os valores dele. */
  sql?: string;
  onRunSql?: (sql: string) => void;
  onInsertInto?: (table: string, values: Record<string, string>) => void;
  /** Tabela vazia: inserir o primeiro registro. */
  onInsertRecord?: () => void;
}

/** Estados sem tabela (executando, vazio, erro, comando sem retorno). Retorna null quando há grade a exibir. */
export const ResultsGridStates: React.FC<ResultsGridStatesProps> = ({
  queryResult, isExecuting, tableName = null, connection = null, sql = '', onRunSql, onInsertInto, onInsertRecord
}) => {
  if (isExecuting) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-muted-foreground text-xs space-y-3">
        <RotateCw className="w-8 h-8 animate-spin text-primary opacity-80" />
        <p className="font-semibold text-foreground text-sm">Executando consulta no banco de dados...</p>
        <span className="text-2xs opacity-70">Aguardando resposta do servidor...</span>
      </div>
    );
  }

  if (!queryResult) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-muted-foreground text-xs space-y-2">
        <Terminal className="w-8 h-8 opacity-40" />
        <p>Execute uma consulta ou comando SQL para visualizar os resultados aqui.</p>
        <span className="text-2xs opacity-60">Dica: use Ctrl+Enter para executar direto do editor.</span>
      </div>
    );
  }

  if (!queryResult.success) {
    return (
      <SqlErrorPanel
        className="m-3"
        fallbackTitle="Falha na execução do SQL"
        error={queryResult.error ?? 'O banco recusou o comando sem dizer o motivo.'}
        sql={sql}
        connection={connection}
        onRunSql={onRunSql}
        onInsertInto={onInsertInto}
      />
    );
  }

  if (!queryResult.isQuery) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-6">
        <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center text-success mb-3">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-foreground">Comando executado com sucesso!</h3>
        <p className="text-xs text-muted-foreground mt-1">
          {queryResult.affectedRows !== undefined
            ? `${queryResult.affectedRows} linha(s) afetada(s) no banco de dados.`
            : 'Comando processado sem retorno de linhas.'}
        </p>
        <span className="text-2xs font-mono text-muted-foreground mt-2">
          Tempo decorrido: {queryResult.executionTimeMs} ms
        </span>
      </div>
    );
  }

  if (queryResult.rows && queryResult.rows.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-muted-foreground text-xs">
        <EmptyResultNotice tableName={tableName} connection={connection} />
        {tableName && onInsertRecord && (
          <button
            type="button"
            onClick={onInsertRecord}
            className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Inserir registro
          </button>
        )}
      </div>
    );
  }

  return null;
};
