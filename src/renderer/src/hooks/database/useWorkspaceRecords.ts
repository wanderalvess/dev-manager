import { useCallback, useRef, useState } from 'react';
import type { DatabaseConnectionConfig, QueryResult } from '../../../../shared/types';
import { foldIdentifier } from '../../../../shared/sqlIdentifierUtils';
import { showToast } from '../../components/ToastHost';
import type { EditableTableState } from '../../utils/dbPageTypes';
import type { TxMode } from '../../utils/databaseSessionUtils';
import { buildInsertSql, rowToExpressions, rowToUpdateSql } from '../../utils/sqlDmlBuilder';
import { UNKNOWN_TABLE, columnTypesOf, literalContextFor } from '../../utils/sqlRowScript';
import { copyText } from '../useCopyToClipboard';
import type { RecordTarget } from './useRecordForm';

type Row = Record<string, unknown>;

interface UseWorkspaceRecordsParams {
  connection: DatabaseConnectionConfig;
  editableTable: EditableTableState | null;
  resultColumns: string[];
  keyColumns: string[];
  gridPending: number;
  txMode: TxMode;
  rerunLast: () => Promise<void>;
  runStatement: (sql: string) => Promise<QueryResult>;
  execute: (sql: string, maxRows: number) => Promise<QueryResult>;
  onCompare: (table: string, row: Row) => void;
}

const DONE = { insert: 'Registro inserido', duplicate: 'Cópia inserida', edit: 'Registro alterado' } as const;

/** Formulários de registro abertos na aba e as ações da linha da grade (copiar como SQL, editar, duplicar). */
export function useWorkspaceRecords({
  connection, editableTable, resultColumns, keyColumns, gridPending, txMode, rerunLast, runStatement, execute, onCompare
}: UseWorkspaceRecordsParams) {
  // Pilha: cadastrar o registro que falta na tabela pai não pode apagar o que já foi digitado no filho
  const [stack, setStack] = useState<RecordTarget[]>([]);
  const open = (target: RecordTarget) => setStack((prev) => [...prev, target]);
  const close = () => setStack((prev) => prev.slice(0, -1));
  const closeAll = () => setStack([]);

  // A sessão recusa dois comandos ao mesmo tempo: gravar espera a busca da chave estrangeira que ainda está rodando
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const next = queue.current.then(task);
    queue.current = next.catch(() => undefined);
    return next;
  }, []);
  const save = (sql: string) => enqueue(() => runStatement(sql));
  /** Devolve null quando a busca foi trocada por outra antes de chegar a vez dela. */
  const lookup = (sql: string, maxRows: number, isStale: () => boolean) =>
    enqueue(async () => (isStale() ? null : execute(sql, maxRows)));

  // O nome vem do SELECT como a pessoa digitou; no INSERT gerado ele precisa ser o que o banco guarda
  const table = editableTable ? foldIdentifier(editableTable.name, connection.type) : null;
  // Sem chave primária nem ROWID/ctid, mudar "a linha" poderia mudar outras iguais
  const canLocateRow = !!editableTable && editableTable.identity !== 'all-columns';
  const types = columnTypesOf(editableTable);
  const ctx = literalContextFor(connection.type);

  const copySql = async (sql: string, label: string) => {
    if (await copyText(sql)) showToast(`${label} na área de transferência.`, 'success');
    else showToast('Não foi possível copiar.', 'error');
  };

  const openRow = (mode: 'duplicate' | 'edit') => (row: Row) => {
    if (table && editableTable) open({ table, mode, row, columns: editableTable.columns, keyColumns });
  };

  const rowActions = {
    copyInsert: (row: Row) => copySql(buildInsertSql(table ?? UNKNOWN_TABLE, rowToExpressions(row, resultColumns, types, ctx), connection.type), 'INSERT da linha'),
    copyUpdate: canLocateRow ? (row: Row) => copySql(rowToUpdateSql(table!, row, resultColumns, keyColumns, types, ctx), 'UPDATE da linha') : undefined,
    edit: canLocateRow ? openRow('edit') : undefined,
    duplicate: table ? openRow('duplicate') : undefined,
    compare: table ? (row: Row) => onCompare(table, row) : undefined,
    insert: table && editableTable ? () => open({ table, mode: 'insert', columns: editableTable.columns }) : undefined
  };

  const handleSaved = async (target: RecordTarget, _result: QueryResult) => {
    const wasNested = stack.length > 1;
    close();
    const pendingNote = txMode === 'manual' ? ' Falta o Commit (F11).' : '';
    const isOnGrid = target.table === table;
    const nextStep = target.values && !isOnGrid ? (wasNested ? ' Agora grave o registro anterior de novo.' : ' Agora rode o comando de novo.') : '';
    showToast(`${DONE[target.mode]} em ${target.table}.${pendingNote}${nextStep}`, 'success');
    // Com edições pendentes na grade, repetir a consulta as perderia: a pessoa decide quando
    if (isOnGrid && gridPending === 0) await rerunLast();
  };

  return { stack, open, close, closeAll, rowActions, handleSaved, save, lookup };
}

export type GridRowActions = ReturnType<typeof useWorkspaceRecords>['rowActions'];
