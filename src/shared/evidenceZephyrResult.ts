import { summarizeEvidence, type EvidenceStep } from './evidenceTypes';

/** Status de resultado do Zephyr (TEST_RESULT) para cada resultado do Hub. */
export const ZEPHYR_RESULT_STATUS = { passed: 'Pass', failed: 'Fail', pending: 'Not Executed' } as const;

export interface ZephyrExecutionBody {
  status: string;
  comment: string;
  scriptResults: { index: number; status: string; comment?: string }[];
  /** Bugs abertos nos passos reprovados: aparecem vinculados à execução no Zephyr. */
  issueLinks?: string[];
}

/**
 * Resultado por passo do script do caso. Passos importados do Zephyr vão pelo índice que tinham lá; passos
 * criados à mão no Hub (sem índice) só entram no status geral. Passo duplicado (mesmo índice) vira um
 * resultado só: reprovado se algum reprovou, com os comentários juntos.
 * Evidência sem nenhum passo importado mantém o comportamento antigo: índice = posição.
 */
function buildScriptResults(steps: readonly EvidenceStep[]): ZephyrExecutionBody['scriptResults'] {
  const imported = steps.some((s) => s.zephyrIndex !== undefined);
  const byIndex = new Map<number, { failed: boolean; comments: string[] }>();
  steps.forEach((s, position) => {
    const index = imported ? s.zephyrIndex : position;
    if (index === undefined) return;
    const entry = byIndex.get(index) ?? { failed: false, comments: [] };
    if (s.result === 'failed') entry.failed = true;
    if (s.actual?.trim()) entry.comments.push(s.actual.trim());
    byIndex.set(index, entry);
  });
  return [...byIndex.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([index, e]) => ({
      index,
      status: ZEPHYR_RESULT_STATUS[e.failed ? 'failed' : 'passed'],
      ...(e.comments.length ? { comment: e.comments.join('\n').slice(0, 2000) } : {})
    }));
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
  const scriptResults = buildScriptResults(steps);
  const comment = `Evidência do Hub: ${summary.passed} de ${summary.total} passos passaram${summary.failed ? `, ${summary.failed} falharam` : ''}.`;
  const issueLinks = [...new Set(steps.map((s) => s.bugKey).filter((k): k is string => !!k))];
  return { status, comment, scriptResults, ...(issueLinks.length ? { issueLinks } : {}) };
}
