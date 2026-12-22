import crypto from 'crypto';
import { EVIDENCE_BLOCK_KINDS, EVIDENCE_BLOCK_MAX_CHARS, EVIDENCE_PHASES, evaluateBlock, type EvidenceBlock, type EvidenceBlockInput, type EvidenceSession, type EvidenceStep } from '../../../shared/evidenceTypes';
import type { EvidenceServiceDeps } from './dependencies';
import { text } from './evidenceUtils';
import { findEvidenceStep } from './stepService';
import type { EvidenceSessionStore } from './sessionStore';

/** Veredito das regras de cada prova que conta para o resultado (a fase Antes não conta). */
const verdictsOf = (step: EvidenceStep): Map<string, boolean> =>
  new Map((step.blocks ?? []).filter((b) => b.phase !== 'before' && b.verdict).map((b) => [b.id, b.verdict!.passed]));

export class EvidenceBlockService {
  constructor(private readonly sessions: EvidenceSessionStore, private readonly deps: EvidenceServiceDeps) {}

  addBlock(id: string, stepId: string, input: EvidenceBlockInput): EvidenceSession {
    if (!EVIDENCE_BLOCK_KINDS.includes(input.kind)) throw new Error('Tipo de prova inválido.');
    const session = this.sessions.get(id);
    const step = findEvidenceStep(session, stepId);
    const block: EvidenceBlock = {
      id: crypto.randomUUID(),
      kind: input.kind,
      phase: EVIDENCE_PHASES.includes(input.phase) ? input.phase : 'single',
      title: text(input.title, 200),
      request: text(input.request, EVIDENCE_BLOCK_MAX_CHARS),
      response: text(input.response, EVIDENCE_BLOCK_MAX_CHARS),
      meta: text(input.meta, 300),
      checks: text(input.checks, 2000),
      expected: text(input.expected, EVIDENCE_BLOCK_MAX_CHARS),
      environment: text(input.environment, 100),
      createdAt: (this.deps.now?.() ?? new Date()).toISOString()
    };
    block.verdict = evaluateBlock(block);
    const before = verdictsOf(step);
    step.blocks = [...(step.blocks ?? []), block];
    this.applyVerdicts(step, before);
    return this.sessions.write(session);
  }

  /** As regras só mexem no resultado do passo quando o veredito delas muda: editar o título de uma prova não desfaz a decisão do QA. */
  private applyVerdicts(step: EvidenceStep, before: ReadonlyMap<string, boolean>): void {
    const now = verdictsOf(step);
    if (now.size === 0 || (now.size === before.size && [...now].every(([id, passed]) => before.get(id) === passed))) return;
    if ([...now.values()].includes(false)) step.result = 'failed';
    // Bloqueado, ou Reprovado sem nenhuma regra falhando antes, é decisão do QA: regras que passam não o transformam em aprovado.
    else if (step.result === 'pending' || (step.result === 'failed' && [...before.values()].includes(false))) step.result = 'passed';
  }

  updateBlock(id: string, stepId: string, blockId: string, patch: Partial<EvidenceBlockInput>): EvidenceSession {
    const session = this.sessions.get(id);
    const step = findEvidenceStep(session, stepId);
    const block = step.blocks?.find((b) => b.id === blockId);
    if (!block) throw new Error('Prova não encontrada.');
    const before = verdictsOf(step);
    if (patch.phase !== undefined && EVIDENCE_PHASES.includes(patch.phase)) block.phase = patch.phase;
    if (patch.title !== undefined) block.title = text(patch.title, 200);
    if (patch.request !== undefined) block.request = text(patch.request, EVIDENCE_BLOCK_MAX_CHARS);
    if (patch.response !== undefined) block.response = text(patch.response, EVIDENCE_BLOCK_MAX_CHARS);
    if (patch.meta !== undefined) block.meta = text(patch.meta, 300);
    if (patch.checks !== undefined) block.checks = text(patch.checks, 2000);
    if (patch.expected !== undefined) block.expected = text(patch.expected, EVIDENCE_BLOCK_MAX_CHARS);
    if (patch.environment !== undefined) block.environment = text(patch.environment, 100);
    block.verdict = evaluateBlock(block);
    this.applyVerdicts(step, before);
    return this.sessions.write(session);
  }

  deleteBlock(id: string, stepId: string, blockId: string): EvidenceSession {
    const session = this.sessions.get(id);
    const step = findEvidenceStep(session, stepId);
    step.blocks = (step.blocks ?? []).filter((b) => b.id !== blockId);
    return this.sessions.write(session);
  }
}
