import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DatabaseConnectionConfig, DbTableColumnsResult, DbTablesResult } from '../../../../shared/types';
import { loadRelations, readRelations } from '../../utils/schemaRelationsCache';
import { resolveTable } from '../../utils/tableRelations';
import {
  MAX_TABLES,
  diagramEdges,
  initialTables,
  layoutDiagram,
  neighborsOf,
  searchableKey,
  type ColumnsByTable,
  type Offsets,
  type PlacedTable
} from '../../utils/tableDiagram';

/** Leituras simultâneas de colunas: abrir doze tabelas de uma vez não pode ocupar todas as conexões do banco. */
const PARALLEL_READS = 3;
const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** Diagrama a partir de uma tabela: começa nela e nas vizinhas e cresce conforme a pessoa acrescenta outras. */
export function useTableDiagram(connection: DatabaseConnectionConfig, startTable: string) {
  const [, setVersion] = useState(0);
  const [start, setStart] = useState(startTable);
  const [placed, setPlaced] = useState<PlacedTable[]>([]);
  const [offsets, setOffsets] = useState<Offsets>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [reads, setReads] = useState<Record<string, DbTableColumnsResult | undefined>>({});
  const [sameName, setSameName] = useState<Record<string, DbTablesResult | undefined>>({});

  const requested = useRef(new Set<string>());
  const queue = useRef<string[]>([]);
  const running = useRef(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      queue.current = [];
    };
  }, []);

  const entry = readRelations(connection);
  const index = entry?.index ?? null;
  const root = useMemo(() => (index ? resolveTable(index, start) ?? start : null), [index, start]);

  const loadIndex = useCallback(async () => {
    await loadRelations(connection);
    if (alive.current) setVersion((v) => v + 1);
  }, [connection]);
  useEffect(() => {
    if (!readRelations(connection)) void loadIndex();
  }, [connection, loadIndex]);

  const pump = useCallback(() => {
    while (running.current < PARALLEL_READS && queue.current.length > 0) {
      const table = queue.current.shift()!;
      running.current++;
      (window.electronAPI?.getDbTableColumns?.(connection, table) ?? Promise.resolve({ columns: [], error: 'Leitura de colunas indisponível.' }))
        .catch((err): DbTableColumnsResult => ({ columns: [], error: message(err) }))
        .then((result) => {
          running.current--;
          if (!alive.current) return;
          setReads((prev) => ({ ...prev, [table]: result }));
          pump();
        });
    }
  }, [connection]);

  const readColumns = useCallback(
    (tables: string[]) => {
      const missing = tables.filter((t) => !requested.current.has(t));
      if (missing.length === 0) return;
      missing.forEach((t) => requested.current.add(t));
      queue.current.push(...missing);
      pump();
    },
    [pump]
  );

  const retryColumns = (table: string) => {
    requested.current.delete(table);
    setReads((prev) => ({ ...prev, [table]: undefined }));
    readColumns([table]);
  };

  // Quem aponta para a tabela pelo nome da chave só o banco sabe dizer: pergunta quando ela é a inicial ou a escolhida
  const readSameName = useCallback(
    (table: string) => {
      const id = `children:${table}`;
      if (!index || requested.current.has(id)) return;
      requested.current.add(id);
      const key = searchableKey(index, table);
      const read = key ? window.electronAPI?.listDbTablesWithColumn?.(connection, key) : undefined;
      (read ?? Promise.resolve<DbTablesResult>({ tables: [] }))
        .catch((err): DbTablesResult => ({ tables: [], error: message(err) }))
        .then((result) => alive.current && setSameName((prev) => ({ ...prev, [table]: result })));
    },
    [connection, index]
  );

  const focus = selected ?? root;
  useEffect(() => {
    if (!root || !focus) return;
    readColumns([root, focus, ...placed.map((p) => p.table)]);
    readSameName(root);
    readSameName(focus);
  }, [root, focus, placed, readColumns, readSameName]);

  const columns = useMemo<ColumnsByTable>(() => Object.fromEntries(Object.entries(reads).map(([t, r]) => [t, r?.columns])), [reads]);

  // Primeira tela: só depois de saber as colunas da inicial e quem aponta para ela, para não desenhar duas vezes
  const rootReady = !!root && !!reads[root] && !!sameName[root];
  useEffect(() => {
    if (!index || !root || !rootReady || placed.length > 0) return;
    const neighbors = neighborsOf(index, root, (columns[root] ?? []).map((c) => c.name), sameName[root]?.tables ?? []);
    setPlaced(initialTables(root, neighbors));
  }, [index, root, rootReady, placed.length, columns, sameName]);

  const edges = useMemo(() => (index ? diagramEdges(index, placed.map((p) => p.table), columns) : []), [index, placed, columns]);
  const boxes = useMemo(() => layoutDiagram(placed, columns, edges, showAll, offsets), [placed, columns, edges, showAll, offsets]);
  const neighbors = useMemo(
    () => (index && focus ? neighborsOf(index, focus, (columns[focus] ?? []).map((c) => c.name), sameName[focus]?.tables ?? []) : { parents: [], children: [] }),
    [index, focus, columns, sameName]
  );

  const toggle = (table: string, side: 1 | -1) => {
    if (table === root) return;
    if (placed.some((p) => p.table === table)) {
      setPlaced((prev) => prev.filter((p) => p.table !== table));
      setOffsets((prev) => ({ ...prev, [table]: undefined }));
      if (selected === table) setSelected(null);
      return;
    }
    if (placed.length >= MAX_TABLES) return;
    const level = (placed.find((p) => p.table === focus)?.level ?? 0) + side;
    setPlaced((prev) => [...prev, { table, level }]);
  };

  const restart = (table: string) => {
    setPlaced([]);
    setOffsets({});
    setSelected(null);
    setStart(table);
  };

  return {
    status: entry?.error ? ('error' as const) : placed.length > 0 ? ('ready' as const) : ('loading' as const),
    error: entry?.error ?? null,
    retry: loadIndex,
    index,
    root,
    focus,
    select: setSelected,
    placed,
    boxes,
    edges,
    neighbors,
    readErrorOf: (table: string) => reads[table]?.error ?? null,
    isReading: (table: string) => !reads[table],
    childrenRead: focus ? sameName[focus] : undefined,
    retryColumns,
    showAll,
    setShowAll,
    toggle,
    restart,
    isFull: placed.length >= MAX_TABLES,
    move: (table: string, dx: number, dy: number) =>
      setOffsets((prev) => ({ ...prev, [table]: { dx: (prev[table]?.dx ?? 0) + dx, dy: (prev[table]?.dy ?? 0) + dy } })),
    isMoved: Object.values(offsets).some(Boolean),
    resetPositions: () => setOffsets({})
  };
}

export type TableDiagramState = ReturnType<typeof useTableDiagram>;
