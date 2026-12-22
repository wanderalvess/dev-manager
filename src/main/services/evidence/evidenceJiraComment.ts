import {
  BLOCK_KIND_LABEL,
  LINK_KIND_LABEL,
  PHASE_LABEL,
  RESULT_LABEL,
  formatResultCounts,
  maskSecretHeaders,
  summarizeEvidence,
  type EvidenceSession
} from '../../../shared/evidenceTypes';
import { validEvidenceLinks } from './evidenceLinks';

const JIRA_BLOCK_MAX_CHARS = 1500;

/** Bloco {code} do Jira, cortado para o comentário não ficar gigante (o relatório anexo tem o conteúdo completo). */
const jiraCode = (label: string, content: string | undefined): string[] => {
  const body = content?.trim();
  if (!body) return [];
  const cut = body.length > JIRA_BLOCK_MAX_CHARS ? `${body.slice(0, JIRA_BLOCK_MAX_CHARS)}\n… (continua no relatório anexo)` : body;
  return [`_${label}_`, `{code}`, cut.replace(/\{code\}/g, '{ code }'), '{code}'];
};

/** Comentário em wiki markup do Jira Server (REST v2), com o resumo e a lista do que foi anexado. */
export function buildJiraComment(session: EvidenceSession, attached: readonly string[]): string {
  const summary = summarizeEvidence(session.steps);
  const qa = session.kind === 'qa';
  const kind = qa ? 'Evidência de teste' : 'Evidência de desenvolvimento';
  const clean = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();
  const lines = [
    `*${kind}* - ${clean(session.title || session.task)}`,
    qa
      ? `Resultado: *${RESULT_LABEL[summary.verdict]}* (${formatResultCounts(summary)})`
      : `${summary.total} ${summary.total === 1 ? 'passo registrado' : 'passos registrados'}`
  ];
  if (session.environment) lines.push(`Ambiente: ${clean(session.environment)}`);
  if (session.objective) lines.push(`Objetivo: ${clean(session.objective)}`);
  if (session.precondition) lines.push(`Pré-condição: ${clean(session.precondition)}`);
  if (session.checklist?.length) {
    const done = session.checklist.filter((c) => c.done).length;
    lines.push(`Checklist de entrega (${done}/${session.checklist.length}):`);
    // (/) e (x) são os ícones de certo/errado do Jira.
    for (const c of session.checklist) lines.push(`* ${c.done ? '(/)' : '(x)'} ${clean(c.label)}`);
    lines.push('');
  }
  const links = validEvidenceLinks(session);
  if (links.length) {
    lines.push('Links:');
    for (const l of links) {
      // [rótulo|url] é o link do Jira; colchetes e barra no rótulo quebrariam a marcação.
      const label = (l.label ?? '').replace(/[[\]|]/g, ' ').replace(/\s+/g, ' ').trim();
      lines.push(`* ${LINK_KIND_LABEL[l.kind] ?? LINK_KIND_LABEL.other}: ${label ? `[${label}|${l.url}]` : `[${l.url}]`}`);
    }
    lines.push(''); // separa a lista de links da lista numerada dos passos
  }
  session.steps.forEach((step, i) => {
    lines.push(`# ${clean(step.title) || `Passo ${i + 1}`}${qa ? ` - ${RESULT_LABEL[step.result]}` : ''}${step.bugKey ? ` (bug ${step.bugKey})` : ''}`);
  });
  const withBlocks = session.steps.filter((s) => s.blocks?.length);
  if (withBlocks.length) {
    lines.push('', 'h4. Provas');
    for (const step of withBlocks) {
      lines.push(`*${clean(step.title)}*`);
      for (const block of step.blocks ?? []) {
        const head = [PHASE_LABEL[block.phase], BLOCK_KIND_LABEL[block.kind], block.title && clean(block.title), block.meta && clean(block.meta)].filter(Boolean).join(' - ');
        lines.push(`_${head}_`);
        if (block.kind === 'text') lines.push(...jiraCode('Conteúdo', block.response));
        else lines.push(...jiraCode(block.kind === 'sql' ? 'Consulta' : 'Requisição', block.kind === 'api' ? maskSecretHeaders(block.request) : block.request), ...jiraCode(block.kind === 'sql' ? 'Resultado' : 'Resposta', block.response));
      }
    }
  }
  if (attached.length) lines.push('', `Anexos: ${attached.map((a) => `[^${a}]`).join(', ')}`);
  return lines.join('\n');
}
