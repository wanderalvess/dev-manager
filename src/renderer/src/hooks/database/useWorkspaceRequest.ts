import { useEffect, useRef } from 'react';
import type { MonacoSqlEditorHandle } from '../../components/database/sqleditor/MonacoSqlEditor';
import { isDisposableSql } from '../../utils/sqlDmlBuilder';
import type { useDatabaseQuery } from './useDatabaseQuery';
import type { WorkspaceRequest } from './useDatabaseTableActions';
import type { RecordTarget } from './useRecordForm';

/** Atende, uma vez só, o que a lateral pede para esta aba: executar um SQL, inserir texto no cursor ou abrir o formulário. */
export function useWorkspaceRequest(
  request: WorkspaceRequest | null,
  query: ReturnType<typeof useDatabaseQuery>,
  editorRef: React.RefObject<MonacoSqlEditorHandle>,
  openRecord: (target: RecordTarget) => void
) {
  // Sem lembrar o último atendido, voltar para a aba executaria a consulta de novo
  const handled = useRef(0);
  const { isExecuting, resultSql, tx } = query;
  const hasPendingTx = (tx.state?.pendingStatements ?? 0) > 0;

  useEffect(() => {
    if (!request || handled.current === request.id) return;
    const { action } = request;
    if (action.kind === 'run' && isExecuting) {
      // A sessão roda um comando por vez. Trocar de tabela interrompe só a consulta de tabela anterior, e nunca com
      // transação pendente: no PostgreSQL o cancelamento a abortaria. Quando ela terminar, este efeito roda de novo.
      if (isDisposableSql(resultSql) && !hasPendingTx) void tx.cancel();
      return;
    }
    handled.current = request.id;
    // Do histórico pode vir um script inteiro; com um comando só, é o mesmo que executá-lo
    if (action.kind === 'run') void query.handleExecuteScript(action.sql);
    else if (action.kind === 'insert-text') editorRef.current?.insertText(action.text);
    else openRecord(action.target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, isExecuting]);
}
