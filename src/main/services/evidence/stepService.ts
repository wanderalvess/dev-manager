import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { CASE_STEPS_MAX, type EvidenceCaseStep } from '../../../shared/evidenceCaseSteps';
import { isValidEvidenceFileName, sanitizeActions, type EvidenceAction, type EvidenceBlock, type EvidenceMarker, type EvidenceSession, type EvidenceStep, type EvidenceMoveDirection } from '../../../shared/evidenceTypes';
import type { EvidenceServiceDeps } from './dependencies';
import { text, validMarker, RESULTS } from './evidenceUtils';
import type { EvidenceMediaService } from './mediaService';
import type { EvidenceSessionStore } from './sessionStore';

export function findEvidenceStep(session: EvidenceSession, stepId: string): EvidenceStep {
  const step = session.steps.find((item) => item.id === stepId);
  if (!step) throw new Error('Passo não encontrado.');
  return step;
}

export class EvidenceStepService {
  constructor(
    private readonly sessions: EvidenceSessionStore,
    private readonly media: EvidenceMediaService,
    private readonly deps: EvidenceServiceDeps
  ) {}

  addStep(id: string, png: Buffer | null, title?: string, extra?: { actions?: EvidenceAction[]; marker?: EvidenceMarker; expected?: string; testData?: string; zephyrIndex?: number }): EvidenceSession {
    const session = this.sessions.get(id);
    const n = session.steps.length + 1;
    let screenshot: string | undefined;
    if (png && png.length > 0) {
      screenshot = `passo-${String(n).padStart(2, '0')}-${crypto.randomBytes(2).toString('hex')}.png`;
      fs.writeFileSync(path.join(this.sessions.getSessionDir(id), screenshot), png);
    }
    const step: EvidenceStep = {
      id: crypto.randomUUID(),
      title: text(title, 200) ?? `Passo ${n}`,
      result: 'pending',
      screenshot,
      expected: text(extra?.expected, 10000),
      testData: text(extra?.testData, 10000),
      zephyrIndex: extra?.zephyrIndex,
      actions: extra?.actions?.length ? sanitizeActions(extra.actions, () => crypto.randomUUID()) : undefined,
      marker: validMarker(extra?.marker),
      createdAt: (this.deps.now?.() ?? new Date()).toISOString()
    };
    session.steps.push(step);
    return this.sessions.write(session);
  }

  addCaseSteps(id: string, steps: readonly EvidenceCaseStep[]): EvidenceSession {
    const session = this.sessions.get(id);
    const now = (this.deps.now?.() ?? new Date()).toISOString();
    for (const item of steps.slice(0, CASE_STEPS_MAX)) {
      const title = text(item?.title, 200);
      if (!title) continue;
      session.steps.push({
        id: crypto.randomUUID(),
        title,
        testData: text(item.testData, 2000),
        expected: text(item.expected, 2000),
        zephyrIndex: Number.isInteger(item.zephyrIndex) && (item.zephyrIndex as number) >= 0 && (item.zephyrIndex as number) < 1000 ? item.zephyrIndex : undefined,
        result: 'pending',
        createdAt: now
      });
    }
    return this.sessions.write(session);
  }

  setActions(id: string, stepId: string, actions: unknown): EvidenceSession {
    const session = this.sessions.get(id);
    const step = findEvidenceStep(session, stepId);
    const clean = sanitizeActions(actions, () => crypto.randomUUID());
    step.actions = clean.length ? clean : undefined;
    return this.sessions.write(session);
  }

  updateStep(id: string, stepId: string, patch: Partial<Pick<EvidenceStep, 'title' | 'testData' | 'expected' | 'actual' | 'result'>>): EvidenceSession {
    const session = this.sessions.get(id);
    const step = session.steps.find((s) => s.id === stepId);
    if (!step) throw new Error('Passo não encontrado.');
    if (patch.title !== undefined) step.title = text(patch.title, 200) ?? step.title;
    if (patch.testData !== undefined) step.testData = text(patch.testData, 2000);
    if (patch.expected !== undefined) step.expected = text(patch.expected, 10000);
    if (patch.actual !== undefined) step.actual = text(patch.actual, 10000);
    if (patch.result !== undefined && RESULTS.includes(patch.result)) step.result = patch.result;
    return this.sessions.write(session);
  }

  deleteStep(id: string, stepId: string): EvidenceSession {
    const session = this.sessions.get(id);
    const step = session.steps.find((s) => s.id === stepId);
    if (!step) return session;
    session.steps = session.steps.filter((s) => s.id !== stepId);
    if (step.screenshot && isValidEvidenceFileName(step.screenshot)) {
      fs.rmSync(path.join(this.sessions.getSessionDir(id), step.screenshot), { force: true });
    }
    this.media.dropVideo(session, step.video);
    return this.sessions.write(session);
  }

  moveStep(id: string, stepId: string, direction: EvidenceMoveDirection): EvidenceSession {
    const session = this.sessions.get(id);
    const index = session.steps.findIndex((s) => s.id === stepId);
    if (index < 0) throw new Error('Passo não encontrado.');
    const last = session.steps.length - 1;
    const target = direction === 'top' ? 0 : direction === 'bottom' ? last : index + (direction === 'up' ? -1 : 1);
    if (target < 0 || target > last || target === index) return session;
    const [step] = session.steps.splice(index, 1);
    session.steps.splice(target, 0, step);
    return this.sessions.write(session);
  }

  duplicateStep(id: string, stepId: string): EvidenceSession {
    const session = this.sessions.get(id);
    const index = session.steps.findIndex((s) => s.id === stepId);
    if (index < 0) throw new Error('Passo não encontrado.');
    const source = session.steps[index];
    const now = (this.deps.now?.() ?? new Date()).toISOString();
    let screenshot: string | undefined;
    if (source.screenshot && isValidEvidenceFileName(source.screenshot)) {
      const from = path.join(this.sessions.getSessionDir(id), source.screenshot);
      if (fs.existsSync(from)) {
        screenshot = `passo-${String(session.steps.length + 1).padStart(2, '0')}-${crypto.randomBytes(2).toString('hex')}.png`;
        fs.copyFileSync(from, path.join(this.sessions.getSessionDir(id), screenshot));
      }
    }
    const blocks = (source.blocks ?? []).map((b): EvidenceBlock => {
      const proof = b.kind !== 'text';
      const copy: EvidenceBlock = { ...b, id: crypto.randomUUID(), createdAt: now };
      delete copy.verdict;
      if (proof) {
        delete copy.response;
        delete copy.meta;
      }
      return copy;
    });
    const copy: EvidenceStep = {
      id: crypto.randomUUID(),
      title: text(`${source.title} (cópia)`, 200) ?? source.title,
      result: 'pending',
      testData: source.testData,
      expected: source.expected,
      zephyrIndex: source.zephyrIndex,
      screenshot,
      marker: screenshot ? source.marker : undefined,
      actions: source.actions?.length ? sanitizeActions(source.actions, () => crypto.randomUUID()) : undefined,
      blocks: blocks.length ? blocks : undefined,
      createdAt: now
    };
    session.steps.splice(index + 1, 0, copy);
    return this.sessions.write(session);
  }

  /** Grava o print num passo que já existe (os do Zephyr nascem sem print). O arquivo antigo só sai depois do novo estar no disco. */
  setStepImage(id: string, stepId: string, png: Buffer): EvidenceSession {
    if (!png || png.length === 0) throw new Error('Imagem vazia.');
    const session = this.sessions.get(id);
    const step = findEvidenceStep(session, stepId);
    const dir = this.sessions.getSessionDir(id);
    const n = session.steps.indexOf(step) + 1;
    let name: string;
    do name = `passo-${String(n).padStart(2, '0')}-${crypto.randomBytes(2).toString('hex')}.png`;
    while (fs.existsSync(path.join(dir, name)));
    fs.writeFileSync(path.join(dir, name), png);
    if (step.screenshot && isValidEvidenceFileName(step.screenshot)) fs.rmSync(path.join(dir, step.screenshot), { force: true });
    step.screenshot = name;
    // O marcador de clique pertencia ao print antigo.
    delete step.marker;
    return this.sessions.write(session);
  }

  removeScreenshot(id: string, stepId: string): EvidenceSession {
    const session = this.sessions.get(id);
    const step = findEvidenceStep(session, stepId);
    if (step.screenshot && isValidEvidenceFileName(step.screenshot)) {
      fs.rmSync(path.join(this.sessions.getSessionDir(id), step.screenshot), { force: true });
    }
    delete step.screenshot;
    delete step.marker;
    return this.sessions.write(session);
  }
}
