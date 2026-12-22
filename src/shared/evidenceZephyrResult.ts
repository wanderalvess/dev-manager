import { summarizeEvidence, type EvidenceStep } from './evidenceTypes';

/**
 * Status de resultado do Zephyr (TEST_RESULT) para cada resultado do Hub. "Blocked" é o nome padrão do Zephyr Scale;
 * uma instância que renomeou o status recusa o resultado (HTTP 400) e a mensagem pede para conferir o status.
 */
export const ZEPHYR_RESULT_STATUS = { passed: 'Pass', failed: 'Fail', blocked: 'Blocked', pending: 'Not Executed' } as const;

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
 * resultado só: reprovado se algum reprovou, senão bloqueado se algum bloqueou, com os comentários juntos.
 * Evidência sem nenhum passo importado mantém o comportamento antigo: índice = posição.
 */
function buildScriptResults(steps: readonly EvidenceStep[]): ZephyrExecutionBody['scriptResults'] {
  const imported = steps.some((s) => s.zephyrIndex !== undefined);
  const byIndex = new Map<number, { failed: boolean; blocked: boolean; comments: string[] }>();
  steps.forEach((s, position) => {
    const index = imported ? s.zephyrIndex : position;
    if (index === undefined) return;
    const entry = byIndex.get(index) ?? { failed: false, blocked: false, comments: [] };
    if (s.result === 'failed') entry.failed = true;
    if (s.result === 'blocked') entry.blocked = true;
    if (s.actual?.trim()) entry.comments.push(s.actual.trim());
    byIndex.set(index, entry);
  });
  return [...byIndex.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([index, e]) => ({
      index,
      status: ZEPHYR_RESULT_STATUS[e.failed ? 'failed' : e.blocked ? 'blocked' : 'passed'],
      ...(e.comments.length ? { comment: e.comments.join('\n').slice(0, 2000) } : {})
    }));
}

/** Status que o Zephyr vai receber para o passo; null = criado à mão no Hub, só entra no resultado geral. */
export function zephyrStepStatus(steps: readonly EvidenceStep[], position: number, body: ZephyrExecutionBody): string | null {
  const index = steps.some((s) => s.zephyrIndex !== undefined) ? steps[position]?.zephyrIndex : position;
  return body.scriptResults.find((r) => r.index === index)?.status ?? null;
}

/**
 * Monta o corpo do resultado da execução no Zephyr a partir dos passos da evidência, no mesmo formato
 * que o servidor MCP do Zephyr envia (status geral, comentário e resultado por passo).
 * Recusa a publicação enquanto houver passo pendente: o QA decide todos antes de enviar.
 */
export function buildZephyrExecutionBody(steps: readonly EvidenceStep[]): ZephyrExecutionBody {
  if (steps.length === 0) throw new Error('A evidência não tem passos para publicar.');
  const pending = steps.filter((s) => s.result === 'pending').length;
  if (pending > 0) throw new Error(`Há ${pending} ${pending === 1 ? 'passo pendente' : 'passos pendentes'}. Marque o resultado de todos os passos antes de publicar no Zephyr.`);
  const summary = summarizeEvidence(steps);
  const status = ZEPHYR_RESULT_STATUS[summary.verdict === 'failed' ? 'failed' : summary.verdict === 'blocked' ? 'blocked' : 'passed'];
  const scriptResults = buildScriptResults(steps);
  const extra = [
    summary.failed ? `${summary.failed} ${summary.failed === 1 ? 'falhou' : 'falharam'}` : '',
    summary.blocked ? `${summary.blocked} ${summary.blocked === 1 ? 'bloqueado' : 'bloqueados'}` : ''
  ]
    .filter(Boolean)
    .join(', ');
  const comment = `Evidência do Hub: ${summary.passed} de ${summary.total} passos passaram${extra ? `, ${extra}` : ''}.`;
  const issueLinks = [...new Set(steps.map((s) => s.bugKey).filter((k): k is string => !!k))];
  return { status, comment, scriptResults, ...(issueLinks.length ? { issueLinks } : {}) };
}
