/** Estado das seções e pendências de publicação do documento de Spike. Funções puras, usadas pela tela, pelo serviço e pelo MCP. */
import { SPIKE_SECTIONS, type SpikeDocument, type SpikeSectionId } from './spikeDocument';

export type SpikeSectionStatus = 'done' | 'partial' | 'empty';

/** Estado de cada seção para a lista da tela: pronta, incompleta ou falta preencher. */
export function spikeSectionStatus(doc: SpikeDocument, id: SpikeSectionId, sessionStepCount = 0): SpikeSectionStatus {
  const grade = (filled: number, total: number): SpikeSectionStatus => (filled === 0 ? 'empty' : filled < total ? 'partial' : 'done');
  switch (id) {
    case 'summary': {
      const parts = [!!doc.verdict, !!doc.headline, doc.questions.every((q) => !!q.status)];
      // Sem veredito nem frase, dúvidas com situação não bastam para dizer que o resumo começou.
      return !doc.verdict && !doc.headline ? 'empty' : grade(parts.filter(Boolean).length, parts.length);
    }
    case 'evidence': {
      const included = Math.max(0, sessionStepCount - doc.excludedStepIds.length);
      return included > 0 ? 'done' : 'empty';
    }
    case 'findings':
      return doc.findings.length === 0 ? 'empty' : doc.findings.every((f) => f.title && f.found && (f.proof !== 'proven' || f.stepIds.length > 0)) ? 'done' : 'partial';
    case 'risks':
      return doc.risks.length ? 'done' : 'empty';
    case 'nextSteps':
      return doc.nextSteps.length ? 'done' : 'empty';
    default:
      return doc.sections[id] ? 'done' : 'empty';
  }
}

export interface SpikeProblem {
  section: SpikeSectionId;
  message: string;
}

/**
 * O que impede a publicação. Gerar o documento continua permitido (sai marcado como rascunho).
 * `sessionStepIds`, quando informado, também acusa evidência ligada que não existe mais na sessão.
 */
export function spikePublishProblems(doc: SpikeDocument, sessionStepIds?: readonly string[]): SpikeProblem[] {
  const problems: SpikeProblem[] = [];
  if (!doc.verdict) problems.push({ section: 'summary', message: 'Escolha o veredito no resumo da conclusão.' });
  if (!doc.headline) problems.push({ section: 'summary', message: 'Escreva a conclusão em uma frase.' });
  doc.questions.forEach((q, i) => {
    if (!q.status) problems.push({ section: 'summary', message: `Informe a situação da dúvida ${i + 1} da issue.` });
  });
  for (const def of SPIKE_SECTIONS) {
    if (!def.required || def.id === 'summary') continue;
    if (spikeSectionStatus(doc, def.id) === 'empty') problems.push({ section: def.id, message: `Preencha a seção "${def.title}".` });
  }
  const known = sessionStepIds ? new Set(sessionStepIds) : null;
  doc.findings.forEach((f, i) => {
    const name = f.title || `Achado ${i + 1}`;
    if (!f.title || !f.found) problems.push({ section: 'findings', message: `"${name}": informe o título e o que foi encontrado.` });
    const linked = known ? f.stepIds.filter((id) => known.has(id) && !doc.excludedStepIds.includes(id)) : f.stepIds;
    if (f.proof === 'proven' && linked.length === 0) problems.push({ section: 'findings', message: `"${name}" está como comprovado, mas não tem evidência ligada no documento.` });
  });
  return problems;
}
