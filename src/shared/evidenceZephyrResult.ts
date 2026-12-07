import { summarizeEvidence, type EvidenceStep } from './evidenceTypes';

/** Status de resultado do Zephyr (TEST_RESULT) para cada resultado do Hub. */
export const ZEPHYR_RESULT_STATUS = { passed: 'Pass', failed: 'Fail', pending: 'Not Executed' } as const;

export interface ZephyrExecutionBody {
  status: string;
  comment: string;
  scriptResults: { index: number; status: string; comment?: string }[];
}

/**
 * Monta o corpo do resultado da execução no Zephyr a partir dos passos da evidência, no mesmo formato
 * que o servidor MCP do Zephyr envia (status geral, comentário e resultado por passo).
 * Recusa a publicação enquanto houver passo pendente: o QA decide todos antes de enviar.
 */
export function buildZephyrExecutionBody(steps: readonly EvidenceStep[]): ZephyrExecutionBody {
  if (steps.length === 0) throw new Error('A evidência não tem passos para publicar.');
  const pending = steps.filter((s) => s.result === 'pending').length;
  if (pending > 0) throw new Error(`Há ${pending} ${pending === 1 ? 'passo pendente' : 'passos pendentes'}. Marque Aprovado ou Reprovado em todos antes de publicar no Zephyr.`);
  const summary = summarizeEvidence(steps);
  const status = ZEPHYR_RESULT_STATUS[summary.verdict === 'failed' ? 'failed' : 'passed'];
  const scriptResults = steps.map((s, index) => ({
    index,
    status: ZEPHYR_RESULT_STATUS[s.result],
    ...(s.actual?.trim() ? { comment: s.actual.trim().slice(0, 2000) } : {})
  }));
  const comment = `Evidência do Hub: ${summary.passed} de ${summary.total} passos passaram${summary.failed ? `, ${summary.failed} falharam` : ''}.`;
  return { status, comment, scriptResults };
}
