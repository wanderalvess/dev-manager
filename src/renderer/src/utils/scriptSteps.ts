import type { QueryResult } from '../../../shared/types';
import { classifySqlStatement, stripLeadingComments } from '../../../shared/sqlStatementUtils';

export type ScriptStepStatus = 'waiting' | 'running' | 'ok' | 'error' | 'skipped';

/** Um comando do script e o que ele devolveu. */
export interface ScriptStep {
  sql: string;
  binds: Record<string, any>;
  /** O comando com os valores no lugar das variáveis: é dele que a ajuda do erro tira os dados. */
  shownSql: string;
  status: ScriptStepStatus;
  result: QueryResult | null;
  /** As linhas saíram da memória para dar lugar às dos comandos seguintes; a consulta roda de novo ao ser aberta. */
  isReleased?: boolean;
}

/**
 * O comando pode rodar de novo sem gravar duas vezes. Devolver linhas não basta: no PostgreSQL, `UPDATE ... RETURNING`
 * também devolve. `SELECT ... FOR UPDATE` pode: a trava já é da própria sessão.
 */
export const canRunAgain = (sql: string): boolean => {
  const body = stripLeadingComments(sql.trim()).trim();
  return classifySqlStatement(sql) === 'select' || /^(SELECT|SHOW|DESC|DESCRIBE)\b/i.test(body);
};

/** Linhas guardadas de um script inteiro. Vinte consultas de dez mil linhas travariam a tela. */
export const MAX_SCRIPT_ROWS = 50_000;

/** Solta as linhas das consultas mais antigas quando o total passa do limite. Só do que pode rodar de novo sem efeito. */
export function releaseOldRows(steps: ScriptStep[], max = MAX_SCRIPT_ROWS): ScriptStep[] {
  let total = steps.reduce((sum, s) => sum + (s.result?.rows.length ?? 0), 0);
  if (total <= max) return steps;
  const newest = steps.reduce((last, s, i) => (s.result ? i : last), -1);
  return steps.map((step, i) => {
    const rows = step.result?.rows.length ?? 0;
    if (total <= max || i === newest || rows === 0 || !canRunAgain(step.sql)) return step;
    total -= rows;
    return { ...step, isReleased: true, result: { ...step.result!, rows: [] } };
  });
}

/**
 * O que mostrar quando o script para: o erro; sem erro, a última consulta; sem consulta, o último comando executado.
 * `from` é onde esta rodada começou: um erro de antes de "Continuar" já foi visto.
 */
export function stepToShow(steps: ScriptStep[], from = 0): number {
  const failed = steps.findIndex((s, i) => i >= from && s.status === 'error');
  if (failed >= 0) return failed;
  let last = from;
  for (let i = from; i < steps.length; i++) if (steps[i].result) last = i;
  for (let i = last; i >= from; i--) if (steps[i].result?.isQuery) return i;
  return last;
}

export interface ScriptSummary {
  total: number;
  done: number;
  failed: number;
  skipped: number;
  /** Posição do comando em execução, contada a partir de 1. */
  running: number | null;
  timeMs: number;
}

export function summarizeScript(steps: ScriptStep[]): ScriptSummary {
  const count = (status: ScriptStepStatus) => steps.filter((s) => s.status === status).length;
  // Entre dois comandos nenhum está rodando: o próximo da fila é o que vale
  const running = steps.findIndex((s) => s.status === 'running' || s.status === 'waiting');
  return {
    total: steps.length,
    done: count('ok'),
    failed: count('error'),
    skipped: count('skipped'),
    running: running < 0 ? null : running + 1,
    timeMs: steps.reduce((sum, s) => sum + (s.result?.executionTimeMs ?? 0), 0)
  };
}

/** Primeira linha do comando, sem os comentários de cima. */
export const stepTitle = (sql: string): string => stripLeadingComments(sql.trim()).split('\n')[0].trim().slice(0, 120) || sql.trim().slice(0, 120);

/** O que o comando fez, em poucas palavras. */
export function stepOutcome({ status, result }: ScriptStep): string {
  if (status === 'waiting') return 'na fila';
  if (status === 'running') return 'executando';
  if (status === 'skipped') return 'não executado';
  if (status === 'error') return result?.error?.split('\n')[0] ?? 'erro';
  const n = result?.isQuery ? result.rowCount : result?.affectedRows ?? 0;
  const lines = `${n.toLocaleString('pt-BR')} ${n === 1 ? 'linha' : 'linhas'}`;
  if (result?.isQuery) return result.truncated ? `${lines} (há mais)` : lines;
  return n > 0 ? `${lines} ${n === 1 ? 'afetada' : 'afetadas'}` : 'concluído';
}
