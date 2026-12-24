import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DbCompareFilter, DbCompareRequest, DbCompareResult, DbCompareSideName } from '../../../../shared/databaseCompareTypes';
import type { DatabaseConnectionConfig, TableColumnInfo } from '../../../../shared/types';
import { isIsoUtc, isoToLocalText } from '../../../../shared/sqlLiteral';
import { readLastTarget, storeLastTarget } from '../../utils/comparePrefs';
import { NULL_SIGIL, isNullSigil } from '../../utils/databaseMutationUtils';
import { literalContextFor } from '../../utils/sqlRowScript';

type FixedText = Record<DbCompareSideName, Record<string, string>>;

/** O que comparar: uma tabela inteira ou, com `row`, o registro clicado na grade. */
export interface CompareSubject {
  table: string;
  row?: Record<string, unknown>;
}

interface UseTableCompareParams {
  subject: CompareSubject;
  source: DatabaseConnectionConfig;
  connections: DatabaseConnectionConfig[];
}

const FAILED: Omit<DbCompareResult, 'error'> = {
  success: false, reason: 'read-failed', executionTimeMs: 0, columns: [], keyColumns: [], matchColumns: [], onlyInSource: [], onlyInTarget: [], skipped: [],
  equal: 0, different: [], onlySource: [], onlyTarget: []
};
const failed = (err: unknown): DbCompareResult => ({ ...FAILED, error: err instanceof Error ? err.message : String(err) });

/** Campos preenchidos de um lado; `[NULL]` procura a linha sem valor e campo em branco não filtra. */
function toFixed(texts: Record<string, string>, keyColumns: string[]): Record<string, string | null> {
  return Object.fromEntries(keyColumns.filter((c) => (texts[c] ?? '') !== '').map((c) => [c, isNullSigil(texts[c]) ? null : texts[c]]));
}

/** Estado da janela de comparação: os dois lados, a chave, os filtros e o último resultado. */
export function useTableCompare({ subject, source, connections }: UseTableCompareParams) {
  const { table, row } = subject;
  const { convertIsoDates } = literalContextFor(source.type);
  const candidates = useMemo(() => connections.filter((c) => c.type === source.type), [connections, source.type]);
  const others = candidates.filter((c) => c.id !== source.id);
  const [initial] = useState(() => {
    const last = others.find((c) => c.id === readLastTarget(source.id));
    // Só roda sozinha quando o destino não é um palpite: o último usado ou o único que existe
    return { targetId: (last ?? others[0] ?? source).id, isSure: !!last || others.length === 1 };
  });

  const [targetId, setTargetId] = useState(initial.targetId);
  const [columns, setColumns] = useState<TableColumnInfo[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [keyColumns, setKeyColumns] = useState<string[]>([]);
  const [fixed, setFixed] = useState<FixedText>({ source: {}, target: {} });
  const [filters, setFilters] = useState<DbCompareFilter[]>([]);
  const [ran, setRan] = useState<{ request: DbCompareRequest; result: DbCompareResult } | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const runId = useRef(0);
  const target = candidates.find((c) => c.id === targetId) ?? source;

  /** Resultado de uma escolha que já mudou engana: some junto com ela. */
  const discardResult = () => {
    runId.current++;
    setRan(null);
    setIsRunning(false);
  };

  const rowText = useCallback(
    (column: string): string => {
      const value = row?.[column];
      if (value === undefined) return '';
      if (value === null) return NULL_SIGIL;
      return convertIsoDates && isIsoUtc(value) ? isoToLocalText(value) : String(value);
    },
    [row, convertIsoDates]
  );
  const applyKey = useCallback(
    (names: string[]) => {
      setKeyColumns(names);
      if (row) setFixed((prev) => ({ source: Object.fromEntries(names.map((c) => [c, prev.source[c] ?? rowText(c)])), target: prev.target }));
    },
    [row, rowText]
  );

  useEffect(() => {
    let cancelled = false;
    const load = window.electronAPI?.getDbTableColumns?.(source, table) ?? Promise.resolve({ columns: [], error: 'Indisponível nesta versão.' });
    load
      .catch((err) => ({ columns: [] as TableColumnInfo[], error: err instanceof Error ? err.message : String(err) }))
      .then(({ columns: read, error }) => {
        if (cancelled) return;
        if (error || read.length === 0) setLoadError(error || `Não foi possível ler as colunas de ${table}.`);
        setColumns(read);
        applyKey(read.filter((c) => c.isPrimaryKey).map((c) => c.name));
      });
    return () => {
      cancelled = true;
    };
  }, [source, table, applyKey]);

  const run = async () => {
    const id = ++runId.current;
    const request: DbCompareRequest = {
      table,
      source: { connection: source, fixed: toFixed(fixed.source, keyColumns) },
      target: { connection: target, fixed: toFixed(fixed.target, keyColumns) },
      keyColumns,
      filters: filters.filter((f) => f.column && f.value.trim())
    };
    setIsRunning(true);
    const result = await (window.electronAPI?.compareDbTables?.(request) ?? Promise.resolve(failed('Indisponível nesta versão.'))).catch(failed);
    if (id !== runId.current) return;
    setIsRunning(false);
    setRan({ request, result });
    if (result.success && target.id !== source.id) storeLastTarget(source.id, target.id);
  };

  // Um registro com destino certo já abre comparado
  const runRef = useRef(run);
  runRef.current = run;
  const canAutoRun = !!row && initial.isSure && keyColumns.length > 0 && keyColumns.every((c) => row[c] !== undefined);
  const autoRan = useRef(false);
  useEffect(() => {
    if (!canAutoRun || autoRan.current) return;
    autoRan.current = true;
    void runRef.current();
  }, [canAutoRun]);

  const primaryKey = (columns ?? []).filter((c) => c.isPrimaryKey).map((c) => c.name);
  return {
    candidates, source, target, columns, loadError, keyColumns, primaryKey, fixed, filters, ran, isRunning, run,
    isSingleRow: !!row,
    convertIsoDates,
    setTarget: (id: string) => { discardResult(); setTargetId(id); },
    setKey: (names: string[]) => { discardResult(); applyKey(names); },
    setFixedText: (side: DbCompareSideName, column: string, text: string) => {
      discardResult();
      setFixed((prev) => ({ ...prev, [side]: { ...prev[side], [column]: text } }));
    },
    setFilters: (next: DbCompareFilter[]) => { discardResult(); setFilters(next); }
  };
}

export type TableCompareState = ReturnType<typeof useTableCompare>;
