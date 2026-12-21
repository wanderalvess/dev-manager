import crypto from 'crypto';
import { EVIDENCE_BLOCK_KINDS, EVIDENCE_BLOCK_MAX_CHARS, EVIDENCE_PHASES, evaluateChecks, type EvidenceBlock, type EvidenceBlockInput, type EvidenceSession, type EvidenceStep } from '../../../shared/evidenceTypes';
import type { EvidenceServiceDeps } from './dependencies';
import { text } from './evidenceUtils';
import { findEvidenceStep } from './stepService';
import type { EvidenceSessionStore } from './sessionStore';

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
      environment: text(input.environment, 100),
      createdAt: (this.deps.now?.() ?? new Date()).toISOString()
    };
    block.verdict = evaluateChecks(block.checks, block);
    step.blocks = [...(step.blocks ?? []), block];
    this.applyVerdicts(step);
    return this.sessions.write(session);
  }

  private applyVerdicts(step: EvidenceStep): void {
    const verdicts = (step.blocks ?? []).filter((b) => b.phase !== 'before' && b.verdict).map((b) => b.verdict!);
    if (verdicts.length === 0) return;
    if (verdicts.some((v) => !v.passed)) step.result = 'failed';
    // Bloqueado é decisão do QA (o passo não pôde ser executado): regras que passam não o transformam em aprovado.
    else if (step.result !== 'passed' && step.result !== 'blocked') step.result = 'passed';
  }

  updateBlock(id: string, stepId: string, blockId: string, patch: Partial<EvidenceBlockInput>): EvidenceSession {
    const session = this.sessions.get(id);
    const block = findEvidenceStep(session, stepId).blocks?.find((b) => b.id === blockId);
    if (!block) throw new Error('Prova não encontrada.');
    if (patch.phase !== undefined && EVIDENCE_PHASES.includes(patch.phase)) block.phase = patch.phase;
    if (patch.title !== undefined) block.title = text(patch.title, 200);
    if (patch.request !== undefined) block.request = text(patch.request, EVIDENCE_BLOCK_MAX_CHARS);
    if (patch.response !== undefined) block.response = text(patch.response, EVIDENCE_BLOCK_MAX_CHARS);
    if (patch.meta !== undefined) block.meta = text(patch.meta, 300);
    if (patch.checks !== undefined) block.checks = text(patch.checks, 2000);
    if (patch.environment !== undefined) block.environment = text(patch.environment, 100);
    block.verdict = evaluateChecks(block.checks, block);
    this.applyVerdicts(findEvidenceStep(session, stepId));
    return this.sessions.write(session);
  }

  deleteBlock(id: string, stepId: string, blockId: string): EvidenceSession {
    const session = this.sessions.get(id);
    const step = findEvidenceStep(session, stepId);
    step.blocks = (step.blocks ?? []).filter((b) => b.id !== blockId);
    return this.sessions.write(session);
  }
}
