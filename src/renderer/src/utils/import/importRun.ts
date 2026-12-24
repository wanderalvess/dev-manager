import { MAX_IMPORT_ROW_ERRORS, type DbImportBatch, type DbImportBatchResult } from '../../../../shared/databaseImportTypes';
import type { LiteralContext } from '../../../../shared/sqlLiteral';
import { toSqlLiteral } from '../../../../shared/sqlLiteral';
import { buildInsertSql } from '../sqlDmlBuilder';
import type { ImportPlan, ImportRow } from './importPlan';

const BATCH_ROWS = 500;
/** O servidor do modo web recusa corpo acima de 100 KB; sobra espaço para o nome das colunas. */
const BATCH_BYTES = 70 * 1024;

/** Lotes por quantidade e tamanho. Linha maior que o limite vai sozinha. */
export function splitBatches(rows: ImportRow[], maxRows = BATCH_ROWS, maxBytes = BATCH_BYTES): ImportRow[][] {
  const encoder = new TextEncoder();
  const batches: ImportRow[][] = [];
  let current: ImportRow[] = [];
  let bytes = 0;
  for (const row of rows) {
    const size = encoder.encode(JSON.stringify(row.values)).length + 1;
    if (current.length > 0 && (current.length >= maxRows || bytes + size > maxBytes)) {
      batches.push(current);
      current = [];
      bytes = 0;
    }
    current.push(row);
    bytes += size;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

export interface ImportSession {
  insertRows: (batch: DbImportBatch) => Promise<DbImportBatchResult>;
  commit: () => Promise<unknown>;
  rollback: () => Promise<unknown>;
}

export interface ImportLineError {
  line: number;
  message: string;
}

export interface ImportProgress {
  done: number;
  total: number;
  errors: number;
}

export type ImportOutcome =
  | { status: 'done'; inserted: number }
  /** `waiting`: o banco ainda não respondeu ao cancelamento. Nada foi confirmado, então nada fica gravado. */
  | { status: 'stopped'; waiting: boolean }
  /** `error` é falha geral; `lines`, as linhas recusadas. `more`: parou de procurar ao chegar no limite. */
  | { status: 'failed'; lines: ImportLineError[]; more: boolean; error?: string }
  /** A confirmação falhou no meio do caminho: não dá para afirmar se gravou. */
  | { status: 'unknown'; error: string };

export interface StopSignal {
  isStopped: () => boolean;
  /** Resolve quando não vale mais esperar o banco responder ao cancelamento. */
  gaveUp: Promise<void>;
}

const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/**
 * Grava tudo numa transação só. Linha recusada não interrompe na primeira: segue até 50, para a pessoa corrigir o
 * arquivo de uma vez, e no fim desfaz tudo.
 */
export async function runImport(
  session: ImportSession,
  table: string,
  plan: ImportPlan,
  onProgress: (progress: ImportProgress) => void,
  { isStopped, gaveUp }: StopSignal
): Promise<ImportOutcome> {
  const total = plan.rows.length;
  const lines: ImportLineError[] = [];
  let done = 0;
  let inserted = 0;
  let error: string | undefined;

  for (const rows of splitBatches(plan.rows)) {
    if (isStopped()) break;
    const pending = session
      .insertRows({ table, columns: plan.columns, rows: rows.map((r) => r.values) })
      .catch((err): DbImportBatchResult => ({ success: false, inserted: 0, rowErrors: [], error: messageOf(err) }));
    const result = await Promise.race([pending, gaveUp]);
    // Sem confirmar, o banco desfaz tudo quando a sessão fechar
    if (!result) return { status: 'stopped', waiting: true };
    for (const e of result.rowErrors) lines.push({ line: rows[e.index]?.line ?? 0, message: e.message });
    inserted += result.inserted;
    done += rows.length;
    error = result.error;
    onProgress({ done, total, errors: lines.length });
    if (error || lines.length >= MAX_IMPORT_ROW_ERRORS) break;
  }

  // Só confirma com a conta exata: qualquer diferença desfaz
  if (!isStopped() && !error && lines.length === 0 && inserted === total) {
    try {
      await session.commit();
      return { status: 'done', inserted };
    } catch (err) {
      return { status: 'unknown', error: messageOf(err) };
    }
  }
  // Conexão que caiu já desfez sozinha; fechar a sessão também desfaz
  await session.rollback().catch(() => undefined);
  if (isStopped()) return { status: 'stopped', waiting: false };
  if (!error && lines.length === 0) error = `O banco gravou ${inserted} de ${total} linhas sem dizer o motivo.`;
  return { status: 'failed', lines: lines.slice(0, MAX_IMPORT_ROW_ERRORS), more: lines.length >= MAX_IMPORT_ROW_ERRORS && done < total, error };
}

/** Acima disto o editor fica pesado, e a importação resolve melhor. */
export const MAX_SCRIPT_ROWS = 1000;

export function importScript(table: string, plan: ImportPlan, ctx: LiteralContext): string {
  // As datas já estão em `AAAA-MM-DD HH:MM:SS`, sem fuso
  const literal: LiteralContext = { ...ctx, convertIsoDates: false };
  return plan.rows
    .slice(0, MAX_SCRIPT_ROWS)
    .map(({ values }) => {
      let next = 0;
      return buildInsertSql(table, plan.columns.map((c) => [c.name, c.expression ?? toSqlLiteral(values[next++], c.type, literal)]), ctx.dialect, 'line');
    })
    .join('\n');
}
