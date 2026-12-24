import { useCallback, useMemo, useState } from 'react';
import type { DatabaseConnectionConfig, QueryResult, TableColumnInfo } from '../../../../shared/types';
import { buildInsertSql, buildUpdateSql, type ColumnExpression } from '../../utils/sqlDmlBuilder';
import { toSqlLiteral } from '../../../../shared/sqlLiteral';
import { literalContextFor } from '../../utils/sqlRowScript';
import {
  changedExpressions,
  fieldOf,
  fieldProblem,
  fieldsFromRow,
  initialFieldFilter,
  missingRequired,
  visibleColumns,
  type RecordField,
  type RecordFieldFilter,
  type RecordFields,
  type RecordFormMode
} from '../../utils/recordForm';
import { useTableStructure } from './useTableStructure';

export interface RecordTarget {
  /** Nome como o banco guarda (`TABELA` ou `schema.tabela`), sem aspas. */
  table: string;
  mode: RecordFormMode;
  /** Colunas já conhecidas; sem elas o formulário busca. */
  columns?: TableColumnInfo[];
  /** Texto dos campos que já vêm preenchidos (cadastro que faltava numa chave estrangeira); `=` na frente é expressão. */
  values?: Record<string, string>;
  /** Linha de origem ao duplicar ou editar. */
  row?: Record<string, unknown>;
  /** Como localizar a linha ao editar: chave primária ou ROWID/ctid. */
  keyColumns?: string[];
}

/** Consulta auxiliar do formulário; devolve null se ficou velha antes de rodar. */
export type RunLookup = (sql: string, maxRows: number, isStale: () => boolean) => Promise<QueryResult | null>;

interface UseRecordFormParams {
  target: RecordTarget;
  connection: DatabaseConnectionConfig;
  runStatement: (sql: string) => Promise<QueryResult>;
  onSaved: (target: RecordTarget, result: QueryResult) => void;
}

/** Estado do formulário de registro: colunas, valores digitados, o comando gerado e a gravação. */
export function useRecordForm({ target, connection, runStatement, onSaved }: UseRecordFormParams) {
  const ctx = useMemo(() => literalContextFor(connection.type), [connection.type]);
  const { columns, isLoading, loadError } = useTableStructure(connection, target.table, target.columns);

  const original = useMemo<RecordFields>(
    () => (target.row ? fieldsFromRow(target.row, target.columns ?? [], ctx.convertIsoDates) : {}),
    [target, ctx]
  );
  const [fields, setFields] = useState<RecordFields>(() => {
    if (target.row) return original;
    return Object.fromEntries(Object.entries(target.values ?? {}).map(([name, value]) => [name, { text: value, isNull: false }]));
  });
  const [chosenFilter, setFilter] = useState<RecordFieldFilter | null>(null);
  const [search, setSearch] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<{ error: string; sql: string } | null>(null);

  const filter = chosenFilter ?? initialFieldFilter(target.mode, columns);
  const visible = useMemo(() => visibleColumns(columns, fields, filter, search), [columns, fields, filter, search]);

  const changes = useMemo(() => changedExpressions(target.mode, columns, fields, original, ctx), [target.mode, columns, fields, original, ctx]);
  const changedColumns = useMemo(() => new Set(changes.map(([c]) => c)), [changes]);
  const missing = useMemo(() => missingRequired(target.mode, columns, fields), [target.mode, columns, fields]);
  const problems = useMemo(() => columns.filter((c) => fieldProblem(fieldOf(fields, c.name), c)).map((c) => c.name), [columns, fields]);

  const sql = useMemo(() => {
    if (changes.length === 0) return '';
    if (target.mode !== 'edit') return buildInsertSql(target.table, changes, connection.type);
    const types = new Map(columns.map((c) => [c.name, c.type]));
    const where: ColumnExpression[] = (target.keyColumns ?? []).map((k) => [k, toSqlLiteral(target.row?.[k], types.get(k), ctx)]);
    return where.length > 0 ? buildUpdateSql(target.table, changes, where, connection.type) : '';
  }, [changes, columns, connection.type, ctx, target]);

  const setField = useCallback((column: string, field: RecordField) => {
    setFields((prev) => ({ ...prev, [column]: field }));
  }, []);

  const save = async () => {
    if (!sql || isSaving) return;
    setIsSaving(true);
    setFailure(null);
    try {
      const result = await runStatement(sql);
      if (!result.success) setFailure({ error: result.error ?? 'O banco recusou o comando sem dizer o motivo.', sql });
      else if (result.affectedRows === 0 && target.mode === 'edit') {
        setFailure({ error: 'Nenhuma linha foi alterada: o registro pode ter sido mudado ou apagado por outra pessoa. Rode a consulta de novo e repita.', sql });
      } else onSaved(target, result);
    } finally {
      setIsSaving(false);
    }
  };

  return {
    columns, visible, fields, setField, filter, setFilter, search, setSearch, isLoading, loadError,
    changedColumns, missing, problems, sql, save, isSaving, failure
  };
}
