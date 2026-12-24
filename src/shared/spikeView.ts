/** O que a tela e o MCP recebem ao abrir um documento de Spike: o documento, um resumo dos passos da sessão e as pendências. */
import type { EvidenceSession } from './evidenceTypes';
import { spikePublishProblems, type SpikeProblem } from './spikeChecks';
import type { SpikeDocument } from './spikeDocument';

export interface SpikeStepSummary {
  id: string;
  title: string;
  /** Tipos de prova do passo, para o rótulo da lista: print, API, SQL, texto. */
  kinds: ('print' | 'api' | 'sql' | 'text')[];
  /** Número na seção 3 do documento (3.1, 3.2...); ausente quando o passo está fora dele. */
  ref?: string;
}

export interface SpikeView {
  doc: SpikeDocument;
  sessionTitle: string;
  steps: SpikeStepSummary[];
  problems: SpikeProblem[];
  /** Arquivos da pasta da sessão que podem ser citados como anexo (auditorias, payloads). */
  folderFiles: string[];
}

export interface SpikeCreateInput {
  /** Chave da issue no Jira; com ela, título, descrição e horas vêm de lá. */
  issueKey?: string;
  title?: string;
  /** Sessão de evidência já existente; sem ela, uma nova é criada. */
  sessionId?: string;
}

export function buildSpikeView(doc: SpikeDocument, session: EvidenceSession, folderFiles: string[] = []): SpikeView {
  const excluded = new Set(doc.excludedStepIds);
  let included = 0;
  const steps = session.steps.map((step): SpikeStepSummary => {
    const kinds = new Set<SpikeStepSummary['kinds'][number]>();
    if (step.screenshot) kinds.add('print');
    for (const block of step.blocks ?? []) kinds.add(block.kind);
    return { id: step.id, title: step.title, kinds: [...kinds], ref: excluded.has(step.id) ? undefined : `3.${++included}` };
  });
  return { doc, sessionTitle: session.title, steps, problems: spikePublishProblems(doc, session.steps.map((s) => s.id)), folderFiles };
}

/**
 * Preenche o que falta no resumo a partir dos achados, sem apagar o que o dev já escreveu:
 * situação e resposta de cada dúvida pelo achado que a responde, e as decisões pelos achados que têm quem decide.
 */
export function proposeSpikeSummary(doc: SpikeDocument, makeId: () => string): Pick<SpikeDocument, 'questions' | 'decisions' | 'verdict'> {
  const firstSentence = (text: string): string => (/^.*?[.!?](?=\s|$)/s.exec(text.trim())?.[0] ?? text.trim()).slice(0, 400);
  const questions = doc.questions.map((q) => {
    const finding = doc.findings.find((f) => f.questionId === q.id);
    if (!finding) return q;
    const status = q.status ?? (finding.proof === 'proven' ? 'answered' : finding.proof === 'unverified' ? 'unverified' : 'partial');
    return { ...q, status, answer: q.answer ?? (finding.found ? firstSentence(finding.found) : undefined) };
  });
  const known = new Set(doc.decisions.map((d) => d.text));
  const decisions = [...doc.decisions];
  for (const f of doc.findings) {
    const text = f.recommendation ?? f.title;
    if (!f.decider || !text || known.has(text)) continue;
    known.add(text);
    decisions.push({ id: makeId(), who: f.decider, text });
  }
  const open = questions.some((q) => q.status !== 'answered') || doc.findings.some((f) => f.proof === 'unverified');
  return { questions, decisions, verdict: doc.verdict ?? (doc.findings.length && open ? 'unproven' : undefined) };
}
