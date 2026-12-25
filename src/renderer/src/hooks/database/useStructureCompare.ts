import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DbStructureResult } from '../../../../shared/databaseStructureTypes';
import type { DatabaseConnectionConfig, TableDetails } from '../../../../shared/types';
import { readLastTarget, storeLastTarget } from '../../utils/comparePrefs';
import { buildStructureSql, type StructureSqlEntry } from '../../utils/structureSql';
import { isMissingTableError } from '../../utils/structureView';

/** Uma tabela lida nos dois bancos. Lado vazio: ela não existe lá. */
export interface StructurePair {
  source?: TableDetails;
  target?: TableDetails;
  error?: string;
  /** Conexão que falhou, para o painel de erro dizer como resolver. */
  failedOn?: DatabaseConnectionConfig;
}

/** Cada tabela marcada custa uma leitura por lado: mais que isto prende a conexão por minutos numa rede lenta. */
export const MAX_SQL_TABLES = 100;

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

async function readDetails(connection: DatabaseConnectionConfig, table: string): Promise<TableDetails> {
  const empty = { success: false, name: table, objectType: 'TABLE', columns: [], constraints: [], indexes: [], triggers: [] };
  const read = window.electronAPI?.getDbTableDetails?.(connection, table) ?? Promise.resolve({ ...empty, error: 'Indisponível nesta versão.' });
  return read.catch((err) => ({ ...empty, error: errorText(err) }));
}

interface UseStructureCompareParams {
  /** Só esta tabela: abre direto no detalhe dela, sem ler o catálogo inteiro. */
  table?: string;
  source: DatabaseConnectionConfig;
  connections: DatabaseConnectionConfig[];
}

/** Estado da comparação de estrutura: o destino, a lista de tabelas que mudam e o detalhe da que está aberta. */
export function useStructureCompare({ table, source, connections }: UseStructureCompareParams) {
  const candidates = useMemo(() => connections.filter((c) => c.type === source.type && c.id !== source.id), [connections, source]);
  const [initial] = useState(() => {
    const last = candidates.find((c) => c.id === readLastTarget(source.id));
    return { targetId: (last ?? candidates[0])?.id ?? '', isSure: !!last || candidates.length === 1 };
  });
  const [targetId, setTargetId] = useState(initial.targetId);
  // Destino usado antes, único ou escolhido agora: dá para ler sem perguntar. Senão, espera a pessoa confirmar
  const [isTargetSure, setIsTargetSure] = useState(initial.isSure);
  const target = candidates.find((c) => c.id === targetId) ?? null;

  const [result, setResult] = useState<DbStructureResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [opened, setOpened] = useState<string | null>(table ?? null);
  const [pairs, setPairs] = useState<Record<string, StructurePair>>({});
  const [reading, setReading] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  // Muda quando o destino muda ou a janela fecha: leitura antiga que chega depois é descartada
  const runId = useRef(0);
  useEffect(() => () => void runId.current++, []);

  const readPair = useCallback(
    async (name: string, against: DatabaseConnectionConfig, known: DbStructureResult | null): Promise<StructurePair> => {
      const inSource = !known?.onlyTarget.includes(name);
      const inTarget = !known?.onlySource.includes(name);
      const [a, b] = await Promise.all([inSource ? readDetails(source, name) : undefined, inTarget ? readDetails(against, name) : undefined]);
      const pair: StructurePair = {};
      for (const [side, details, connection] of [['source', a, source], ['target', b, against]] as const) {
        if (!details) continue;
        if (details.success) pair[side] = details;
        // A lista já disse que a tabela existe: aí "não encontrada" é falta de permissão, e não tabela ausente
        else if (known || !isMissingTableError(details.error)) return { error: details.error ?? 'Sem resposta do banco.', failedOn: connection };
      }
      return pair.source || pair.target ? pair : { error: `${name} não existe em nenhum dos dois bancos.` };
    },
    [source]
  );

  const open = useCallback(
    async (name: string, options: { force?: boolean; known?: DbStructureResult | null } = {}) => {
      setOpened(name);
      if (!target || (pairs[name] && !options.force)) return;
      const id = runId.current;
      setReading(name);
      const pair = await readPair(name, target, options.known === undefined ? result : options.known);
      if (id !== runId.current) return;
      setReading((current) => (current === name ? null : current));
      setPairs((prev) => ({ ...prev, [name]: pair }));
      if (!pair.error) storeLastTarget(source.id, target.id);
    },
    [pairs, readPair, result, source.id, target]
  );

  const run = async () => {
    if (!target) return;
    const id = ++runId.current;
    setIsRunning(true);
    setReading(null);
    setPairs({});
    setProgress(null);
    const failed = (error: string): DbStructureResult => ({ success: false, error, executionTimeMs: 0, equal: 0, different: [], onlySource: [], onlyTarget: [], skipped: [] });
    const read = window.electronAPI?.compareDbStructure?.({ source, target }) ?? Promise.resolve(failed('Indisponível nesta versão.'));
    const next = await read.catch((err) => failed(errorText(err)));
    if (id !== runId.current) return;
    setIsRunning(false);
    setResult(next);
    if (!next.success) return;
    storeLastTarget(source.id, target.id);
    const first = next.different[0]?.table ?? next.onlySource[0] ?? next.onlyTarget[0] ?? null;
    if (first) void open(first, { force: true, known: next });
    else setOpened(null);
  };

  const changeTarget = (id: string) => {
    runId.current++;
    setTargetId(id);
    setIsTargetSure(true);
    setReading(null);
    setResult(null);
    setPairs({});
    setIsRunning(false);
    setProgress(null);
    setOpened(table ?? null);
  };

  /** Lê o que falta das tabelas marcadas e monta o SQL. Devolve o erro em vez de gerar um SQL pela metade. */
  const generateSql = async (names: string[]): Promise<{ sql?: string; error?: string }> => {
    if (!target) return {};
    const id = runId.current;
    const entries: StructureSqlEntry[] = [];
    const read: Record<string, StructurePair> = {};
    setProgress({ done: 0, total: names.length });
    try {
      for (const name of names) {
        const pair = pairs[name] && !pairs[name].error ? pairs[name] : await readPair(name, target, result);
        if (id !== runId.current) return {};
        read[name] = pair;
        if (pair.error) return { error: `${name}: ${pair.error}` };
        if (pair.source) {
          const ddl = source.type === 'mysql' ? await window.electronAPI?.getDbObjectDdl?.(source, 'TABLE', name).catch((err) => ({ success: false, ddl: undefined, error: errorText(err) })) : undefined;
          if (id !== runId.current) return {};
          if (ddl && !ddl.success) return { error: `${name}: ${ddl.error}` };
          entries.push({ table: name, source: pair.source, target: pair.target, sourceDdl: ddl?.ddl });
        }
        setProgress((p) => p && { ...p, done: p.done + 1 });
      }
      return { sql: buildStructureSql({ entries, dialect: source.type, sourceName: source.name, targetName: target.name }) };
    } finally {
      if (id === runId.current) {
        setProgress(null);
        setPairs((prev) => ({ ...prev, ...read }));
      }
    }
  };

  // Uma tabela só, com destino certo: já abre comparada
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (table && targetId && isTargetSure) void openRef.current(table);
  }, [table, targetId, isTargetSure]);

  return { candidates, target, changeTarget, result, isRunning, run, opened, open, pair: opened ? pairs[opened] : undefined, reading, progress, generateSql };
}

export type StructureCompareState = ReturnType<typeof useStructureCompare>;
