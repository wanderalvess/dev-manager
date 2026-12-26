import type { EvidenceSession } from '../../../shared/evidenceTypes';
import { summarizeEvidence } from '../../../shared/evidenceTypes';
import { buildZephyrExecutionBody } from '../../../shared/evidenceZephyrResult';
import type { IssueRun, IssueRunCase, IssueRunSendPreview, IssueRunSendPreviewCase } from '../../../shared/issueRun';
import { buildIssueRunJiraComment, issueRunReportName, type IssueRunCommentCase } from '../../../shared/issueRunComment';

/** Um caso marcado que já tem evidência, com a sessão lida do disco. */
export interface PlannedCase {
  runCase: IssueRunCase & { sessionId: string };
  session: EvidenceSession;
  reportName: string;
  preview: IssueRunSendPreviewCase;
  comment: IssueRunCommentCase;
}

export interface SendPlan {
  planned: PlannedCase[];
  preview: IssueRunSendPreview;
}

/** Comentário com os anexos dados (na prévia, todos os planejados; no envio, os que realmente subiram). */
export const commentFor = (run: IssueRun, planned: readonly PlannedCase[], attachments: readonly string[]): string =>
  buildIssueRunJiraComment({ issueKey: run.issueKey, version: run.version, cycleKey: run.cycleKey, cases: planned.map((p) => p.comment), attachments });

/**
 * O que o envio faria, sem enviar nada. Caso marcado sem evidência vira problema do fluxo (nunca some calado); os demais trazem os problemas
 * que o Zephyr recusaria (passo pendente, sem passos). `canSend` exige zero problemas no fluxo e nos casos.
 */
export function planSend(run: IssueRun, getSession: (id: string) => EvidenceSession): SendPlan {
  const planned: PlannedCase[] = [];
  const problems: string[] = [];
  for (const c of run.cases) {
    if (!c.selected) continue;
    if (!c.sessionId) {
      problems.push(`O caso ${c.key} está marcado, mas não tem evidência. Volte à etapa Casos e inicie a execução de novo, ou desmarque-o.`);
      continue;
    }
    const runCase = c as IssueRunCase & { sessionId: string };
    let session: EvidenceSession;
    try {
      session = getSession(runCase.sessionId);
    } catch {
      problems.push(`A evidência do caso ${c.key} não foi encontrada.`);
      continue;
    }
    const caseProblems: string[] = [];
    try {
      buildZephyrExecutionBody(session.steps);
    } catch (err) {
      caseProblems.push(err instanceof Error ? err.message : String(err));
    }
    const summary = summarizeEvidence(session.steps);
    planned.push({
      runCase,
      session,
      reportName: issueRunReportName(session.task, c.key),
      preview: { caseKey: c.key, name: c.name, sessionId: runCase.sessionId, summary, prints: session.steps.filter((s) => s.screenshot).length, problems: caseProblems },
      comment: { caseKey: c.key, name: c.name, summary, bugKeys: session.steps.map((s) => s.bugKey).filter((k): k is string => !!k), environment: session.environment }
    });
  }
  if (!run.cycleKey) problems.push('Informe o ciclo do Zephyr (PROJETO-C123): volte até a etapa Casos, preencha e siga de novo até o envio. O que você já testou continua salvo.');
  if (planned.length === 0) problems.push('Nenhum caso com evidência para enviar. Execute ao menos um caso.');
  for (const p of planned) {
    if (p.runCase.inCycle === false) problems.push(`O caso ${p.runCase.key} não está no ciclo${run.cycleKey ? ` ${run.cycleKey}` : ''}: o Zephyr recusaria o resultado.`);
  }
  const jiraAttachments = planned.map((p) => p.reportName);
  return {
    planned,
    preview: {
      cases: planned.map((p) => p.preview),
      jiraComment: commentFor(run, planned, jiraAttachments),
      jiraAttachments,
      problems,
      canSend: problems.length === 0 && planned.every((p) => p.preview.problems.length === 0)
    }
  };
}
