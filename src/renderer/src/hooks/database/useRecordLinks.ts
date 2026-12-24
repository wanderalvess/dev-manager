import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DatabaseConnectionConfig, QueryResult } from '../../../../shared/types';
import { foldIdentifier } from '../../../../shared/sqlIdentifierUtils';
import type { EditableTableState } from '../../utils/dbPageTypes';
import { loadRelations, readRelations } from '../../utils/schemaRelationsCache';
import { columnTypesOf, literalContextFor } from '../../utils/sqlRowScript';
import { isKeyColumn, linkSql, parentLinks, resolveTable, type RecordLink } from '../../utils/tableRelations';

type Row = Record<string, unknown>;

interface UseRecordLinksParams {
  connection: DatabaseConnectionConfig;
  editableTable: EditableTableState | null;
  queryResult: QueryResult | null;
  /** Abre a consulta em outra aba e executa: a linha de onde a pessoa saiu continua na tela. */
  onOpen: (sql: string) => void;
}

/** De um registro para outro: para onde cada coluna do resultado aponta e quem usa o valor dela. */
export function useRecordLinks({ connection, editableTable, queryResult, onOpen }: UseRecordLinksParams) {
  const [, setVersion] = useState(0);
  const [usage, setUsage] = useState<{ column: string; row: Row } | null>(null);
  const entry = readRelations(connection);
  const index = entry?.index ?? null;

  const load = useCallback(async () => {
    await loadRelations(connection);
    setVersion((v) => v + 1);
  }, [connection]);

  // Só depois do primeiro resultado com linhas: antes disso não há de onde partir, e o catálogo de um ERP leva segundos
  const hasRows = !!queryResult?.success && queryResult.rows.length > 0;
  useEffect(() => {
    if (hasRows && !readRelations(connection)) void load();
  }, [hasRows, queryResult, connection, load]);

  // Outro resultado na aba: a linha da janela aberta já não está na tela
  useEffect(() => setUsage(null), [queryResult]);

  const table = useMemo(
    () => (index && editableTable ? resolveTable(index, foldIdentifier(editableTable.name, connection.type)) : null),
    [index, editableTable, connection.type]
  );
  const columns = queryResult?.columns;
  const parents = useMemo(() => new Map((index ? columns ?? [] : []).map((c) => [c, parentLinks(index!, table, c)])), [index, table, columns]);

  const open = (link: RecordLink, row: Row) => {
    setUsage(null);
    onOpen(linkSql(link, row, columnTypesOf(editableTable), literalContextFor(connection.type)));
  };

  const links = {
    status: index ? ('ready' as const) : entry?.error ? ('error' as const) : ('loading' as const),
    error: entry?.error ?? null,
    retry: load,
    parentsOf: (column: string): RecordLink[] => parents.get(column) ?? [],
    hasUsage: (column: string): boolean => !!index && isKeyColumn(index, table, column),
    showUsage: (column: string, row: Row) => setUsage({ column, row }),
    open
  };

  return { links, index, table, usage, closeUsage: () => setUsage(null) };
}

export type GridLinks = ReturnType<typeof useRecordLinks>['links'];
