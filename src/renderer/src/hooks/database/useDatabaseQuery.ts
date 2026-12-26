import React, { useEffect, useRef, useState } from 'react';
import type {
  DatabaseConnectionConfig,
  ExplainPlanResult,
  QueryResult,
  TableColumnInfo
} from '../../../../shared/types';
import { attachRowIds, lacksPrimaryKey, parseSingleTableSelect } from '../../utils/databaseMutationUtils';
import { buildRowIdSelect } from '../../../../shared/rowIdentity';
import { failedResult, toHistoryItem, type EditableTableState, type ResultTab } from '../../utils/dbPageTypes';
import { changesSchema } from '../../utils/databaseSchemaCache';
import { useDatabaseBinds } from './useDatabaseBinds';
import { useDatabaseHistory } from './useDatabaseHistory';
import { useDatabaseResultView } from './useDatabaseResultView';
import { useDatabaseRowMutations } from './useDatabaseRowMutations';
import { findRiskyStatement, normalizeSqlForExecution } from '../../../../shared/sqlStatementUtils';
import { splitSqlStatements } from '../../../../shared/sqlSplitUtils';
import { extractSqlVariables, substituteBindVariables } from '../../utils/sqlBinds';
import { showToast } from '../../components/ToastHost';
import { buildRiskConfirmMessage } from '../../utils/databaseSessionUtils';
import { useDatabaseSession } from './useDatabaseSession';
import { nextRowLimit } from '../../utils/rowLimitUtils';
import { pendingCount } from '../../utils/gridPendingChanges';
import { requestConfirm } from '../../components/ui/confirmService';

interface UseDatabaseQueryParams {
  sql: string;
  setSql: React.Dispatch<React.SetStateAction<string>>;
  activeConnection: DatabaseConnectionConfig | null;
  activeConnectionId: string;
  tableColumns: Record<string, TableColumnInfo[]>;
  setTableColumns: React.Dispatch<React.SetStateAction<Record<string, TableColumnInfo[]>>>;
  /** Histórico único da página, compartilhado entre as abas (várias instâncias sobrescreveriam o mesmo localStorage). */
  historyState: ReturnType<typeof useDatabaseHistory>;
  /** Um CREATE/ALTER/DROP rodou com sucesso: a lista de tabelas pode ter mudado. */
  onSchemaChanged?: (connection: DatabaseConnectionConfig) => void;
}

/** Execução de SQL, Explain Plan e estado do resultado (grid, binds, histórico e mutações de linha). */
export function useDatabaseQuery({
  sql,
  setSql,
  activeConnection,
  activeConnectionId,
  tableColumns,
  setTableColumns,
  historyState,
  onSchemaChanged
}: UseDatabaseQueryParams) {
  const [maxRows, setMaxRows] = useState<number>(100);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);
  // Comando que gerou o resultado na tela, com os parâmetros já no lugar: é dele que a ajuda do erro tira os valores
  const [resultSql, setResultSql] = useState<string>('');
  const [activeResultTab, setActiveResultTab] = useState<ResultTab>('grid');
  const [isExplaining, setIsExplaining] = useState<boolean>(false);
  const [explainResult, setExplainResult] = useState<ExplainPlanResult | null>(null);
  // Só existe quando o resultado atual veio de um SELECT * FROM <tabela única>
  const [editableTable, setEditableTable] = useState<EditableTableState | null>(null);

  const tx = useDatabaseSession(activeConnection);
  const view = useDatabaseResultView(queryResult, { editableTable, dialect: activeConnection?.type });
  const binds = useDatabaseBinds({
    sql,
    setSql,
    onExecute: (sqlToRun, overrideBinds) => {
      handleExecuteSql(sqlToRun, overrideBinds);
    }
  });
  const mutations = useDatabaseRowMutations({
    activeConnection,
    editableTable,
    reexecute: () => rerunLast(),
    getSessionId: tx.getSessionId,
    txMode: tx.mode
  });

  // Sempre que a seleção de conexão ativa mudar (não a cada refresh da lista), limpa resultado
  useEffect(() => {
    if (activeConnectionId) {
      setQueryResult(null);
      setEditableTable(null);
      mutations.discardPending();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConnectionId]);

  // Última consulta executada com sucesso, para "carregar mais" repetir com um limite maior
  const lastRun = useRef<{ sql: string; binds?: Record<string, any> } | null>(null);

  /**
   * Oracle: ROWID existe em toda tabela (em view a consulta reescrita falha e cai no fallback). PostgreSQL: ctid só serve
   * em tabela comum (relkind 'r'); a checagem prévia evita errar um SELECT dentro da transação manual, o que a abortaria.
   */
  const canUseRowId = async (table: string): Promise<boolean> => {
    if (activeConnection?.type === 'oracle') return true;
    if (activeConnection?.type !== 'postgres') return false;
    try {
      const probe = await tx.execute(`SELECT relkind FROM pg_class WHERE oid = to_regclass('${table}')`, 1);
      return probe.success && probe.rows[0]?.relkind === 'r';
    } catch {
      return false;
    }
  };

  const handleExecuteSql = async (
    customSql?: string,
    overrideBinds?: Record<string, any>,
    limitOverride?: number
  ): Promise<void> => {
    if (!activeConnection) {
      showToast('Selecione ou crie uma conexão antes de executar consultas.', 'info');
      return;
    }

    // Em Oracle, blocos PL/SQL mantêm o ';' final (BEGIN ... END; sem ele dá ORA-06550)
    const cleanSql = normalizeSqlForExecution(customSql ?? sql, activeConnection.type);
    if (!cleanSql) return;

    if (!overrideBinds && binds.promptIfHasVariables(cleanSql)) return;

    const riskMessage = buildRiskConfirmMessage(findRiskyStatement(cleanSql), tx.mode);
    if (riskMessage && !(await requestConfirm({ title: 'Comando de risco', message: riskMessage, confirmLabel: 'Executar', tone: 'warning' }))) return;

    // Alterações do grid ainda não aplicadas se perderiam com o novo resultado
    const pendingChanges = mutations.pendingRef.current;
    if (pendingCount(pendingChanges) > 0) {
      const discard = await requestConfirm({
        title: 'Alterações do grid pendentes',
        message: `Há ${pendingCount(pendingChanges)} alteração(ões) no grid ainda não aplicadas.\n\nDescartá-las e executar a consulta?`,
        confirmLabel: 'Descartar e executar',
        tone: 'warning'
      });
      if (!discard) return;
      mutations.discardPending();
    }

    setIsExecuting(true);
    setQueryResult(null);
    setResultSql(overrideBinds ? substituteBindVariables(cleanSql, overrideBinds) : cleanSql);
    setActiveResultTab('grid');
    view.handleClearAllFilters();

    try {
      const rowLimit = limitOverride ?? maxRows;
      let res = await tx.execute(cleanSql, rowLimit, overrideBinds);
      if (res.success && res.isQuery) lastRun.current = { sql: cleanSql, binds: overrideBinds };

      // Detecta se o resultado veio de um SELECT * FROM <tabela única> — só nesse caso a grid
      // consegue editar/inserir/excluir linhas com segurança (sabe de qual tabela e, com sorte,
      // qual é a chave primária de cada linha).
      const editableTableName = res.success && res.isQuery ? parseSingleTableSelect(cleanSql) : null;
      let nextEditable: EditableTableState | null = null;
      let columnsFailed = false;
      let cols = editableTableName ? tableColumns[editableTableName] : undefined;
      if (editableTableName && !cols && window.electronAPI?.getDbTableColumns) {
        try {
          const colsResult = await window.electronAPI.getDbTableColumns(activeConnection, editableTableName);
          cols = colsResult.columns;
          if (colsResult.error) {
            columnsFailed = true;
            showToast(`Não foi possível carregar as colunas de ${editableTableName}; edição inline desabilitada: ${colsResult.error}`, 'error');
          } else {
            setTableColumns((prev) => ({ ...prev, [editableTableName]: cols || [] }));
          }
        } catch (err) {
          console.error('Erro ao carregar colunas para edição inline:', err);
          cols = [];
        }
      }
      if (editableTableName && !columnsFailed) {
        cols = cols || [];
        nextEditable = { name: editableTableName, columns: cols, identity: lacksPrimaryKey(cols) ? 'all-columns' : 'pk' };

        // Sem PK: busca de novo trazendo ROWID/ctid (oculto) para localizar cada linha com exatidão
        if (nextEditable.identity === 'all-columns' && (await canUseRowId(editableTableName))) {
          const withRowId = buildRowIdSelect(cleanSql, editableTableName, activeConnection.type);
          const rowIdRes = withRowId ? await tx.execute(withRowId, rowLimit, overrideBinds) : null;
          if (rowIdRes?.success && rowIdRes.isQuery) {
            res = attachRowIds(rowIdRes);
            nextEditable.identity = 'rowid';
          }
        }
        if (nextEditable.identity === 'all-columns') {
          showToast(
            'Tabela sem chave primária: as linhas são localizadas por todas as colunas. Duplicatas ou valores formatados (datas, BLOB, números grandes) podem impedir a alteração.',
            'info'
          );
        }
      }
      setQueryResult(res);
      setEditableTable(nextEditable);

      historyState.addHistoryItem(toHistoryItem(cleanSql, activeConnection.name, res));
      if (res.success && changesSchema(cleanSql)) onSchemaChanged?.(activeConnection);
    } catch (err) {
      setQueryResult(failedResult(err, 'Erro inesperado ao executar comando.'));
    } finally {
      setIsExecuting(false);
    }
  };

  /** Repete a consulta que está na grade. O texto do editor pode já ser outro (até um DELETE), por isso não serve aqui. */
  const rerunLast = async (): Promise<void> => {
    const last = lastRun.current;
    if (last) await handleExecuteSql(last.sql, last.binds ?? {});
  };

  /** Roda um comando montado por uma janela (formulário de registro) na sessão do editor, sem trocar o resultado da tela. */
  const runStatement = async (statement: string): Promise<QueryResult> => {
    if (!activeConnection) return failedResult(null, 'Nenhuma conexão selecionada.');
    const clean = normalizeSqlForExecution(statement, activeConnection.type);
    const res = await tx.execute(clean, 1).catch((err) => failedResult(err, 'Erro inesperado ao gravar.'));
    historyState.addHistoryItem(toHistoryItem(clean, activeConnection.name, res));
    return res;
  };

  /** Repete a última consulta com o próximo limite de linhas (ex.: 100 → 250). */
  const handleLoadMore = async (): Promise<void> => {
    const next = nextRowLimit(maxRows);
    const last = lastRun.current;
    if (next === null || !last) return;
    setMaxRows(next);
    await handleExecuteSql(last.sql, last.binds ?? {}, next);
  };

  /** F5: executa todos os comandos em sequência, parando no primeiro erro. Mostra o resultado do último comando. */
  const handleExecuteScript = async (script: string): Promise<void> => {
    if (!activeConnection) {
      showToast('Selecione ou crie uma conexão antes de executar consultas.', 'info');
      return;
    }
    const statements = splitSqlStatements(script);
    if (statements.length === 0) return;
    if (statements.length === 1) {
      await handleExecuteSql(statements[0].text);
      return;
    }
    if (extractSqlVariables(script).length > 0) {
      showToast('Scripts com variáveis (:VAR, &VAR) não são suportados. Execute cada comando com Ctrl+Enter.', 'info');
      return;
    }

    const cleaned = statements.map((s) => normalizeSqlForExecution(s.text, activeConnection.type));
    const risky = cleaned
      .map((sqlText, i) => ({ i, message: buildRiskConfirmMessage(findRiskyStatement(sqlText), tx.mode) }))
      .filter((r) => r.message);
    if (risky.length > 0) {
      const list = risky.map((r) => `  • comando ${r.i + 1}: ${cleaned[r.i].split('\n')[0].slice(0, 70)}`).join('\n');
      const proceed = await requestConfirm({
        title: 'Script com comandos de risco',
        message: `Este script tem ${risky.length} comando(s) que exigem atenção:\n${list}\n\nExecutar o script mesmo assim?`,
        confirmLabel: 'Executar mesmo assim',
        tone: 'warning'
      });
      if (!proceed) return;
    }

    setIsExecuting(true);
    setQueryResult(null);
    setEditableTable(null);
    setActiveResultTab('grid');
    view.handleClearAllFilters();

    let last: QueryResult | null = null;
    let done = 0;
    try {
      for (let i = 0; i < cleaned.length; i++) {
        const res = await tx.execute(cleaned[i], maxRows);
        historyState.addHistoryItem(toHistoryItem(cleaned[i], activeConnection.name, res, `_${i}`));
        setResultSql(cleaned[i]);
        last = res;
        if (!res.success) {
          setQueryResult({ ...res, error: `Comando ${i + 1} de ${cleaned.length} falhou (${done} executado(s) antes):\n${res.error ?? ''}` });
          return;
        }
        done++;
      }
      if (last) setQueryResult(last);
      showToast(`Script concluído: ${done} comando(s) executado(s).`, 'success');
    } catch (err) {
      setQueryResult(failedResult(err, 'Erro inesperado ao executar o script.'));
    } finally {
      setIsExecuting(false);
      if (cleaned.slice(0, done).some(changesSchema)) onSchemaChanged?.(activeConnection);
    }
  };

  const handleExplainPlan = async (customSql?: string) => {
    const statement = customSql ?? sql;
    if (!activeConnection) {
      showToast('Selecione ou crie uma conexão antes de gerar o Explain Plan.', 'info');
      return;
    }
    if (!statement.trim()) return;

    setIsExplaining(true);
    setActiveResultTab('explain');
    try {
      const res = await window.electronAPI.explainDbPlan(activeConnection, statement);
      setExplainResult(res);
    } catch (err: any) {
      setExplainResult({
        success: false,
        planLines: [],
        executionTimeMs: 0,
        error: err?.message || 'Erro inesperado ao gerar Explain Plan.'
      });
    } finally {
      setIsExplaining(false);
    }
  };

  return {
    maxRows,
    setMaxRows,
    isExecuting,
    queryResult,
    resultSql,
    activeResultTab,
    setActiveResultTab,
    isExplaining,
    explainResult,
    editableTable,
    handleExecuteSql,
    handleLoadMore,
    rerunLast,
    runStatement,
    nextLimit: nextRowLimit(maxRows),
    handleExecuteScript,
    handleExplainPlan,
    tx,
    view,
    historyState,
    binds,
    mutations
  };
}
