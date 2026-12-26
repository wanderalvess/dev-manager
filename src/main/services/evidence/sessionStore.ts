import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { buildSessionId, isValidSessionId, sanitizeLinks, type EvidenceLink, type EvidenceSession, type EvidenceSessionInput, type EvidenceSessionListItem } from '../../../shared/evidenceTypes';
import { SPIKE_FILE } from '../../../shared/spikeDocument';
import type { EvidenceServiceDeps } from './dependencies';
import { runSessionCreationTransaction } from './sessionCreationTransaction';
import { text } from './evidenceUtils';
import { sanitizeChecklist } from '../../../shared/evidenceDevContext';
import { writeUserFileSync } from '../../utils/atomicWrite';

const SESSION_FILE = 'session.json';

/** Só guarda chave de ciclo do Zephyr válida (PROJ-C123), em maiúsculas. */
const cycleKeyOf = (raw: unknown): string | undefined => {
  const key = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return /^[A-Z][A-Z0-9_]{1,20}-C\d{1,9}$/.test(key) ? key : undefined;
};

export class EvidenceSessionStore {
  constructor(private readonly deps: EvidenceServiceDeps) {}

  getRootDir(): string {
    return this.deps.rootDir;
  }

  private dirOf(id: string): string {
    if (!isValidSessionId(id)) throw new Error('Sessão inválida.');
    const [slug, stamp] = id.split('__');
    const dir = path.join(this.deps.rootDir, slug, stamp);
    const rel = path.relative(this.deps.rootDir, dir);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('Sessão inválida.');
    return dir;
  }

  getSessionDir(id: string): string {
    return this.dirOf(id);
  }

  write(session: EvidenceSession): EvidenceSession {
    session.updatedAt = (this.deps.now?.() ?? new Date()).toISOString();
    writeUserFileSync(path.join(this.dirOf(session.id), SESSION_FILE), JSON.stringify(session, null, 2), 'a evidência');
    return session;
  }

  private checklistField(raw: unknown): { checklist?: EvidenceSession['checklist'] } {
    const checklist = sanitizeChecklist(raw, () => crypto.randomUUID());
    return checklist.length ? { checklist } : {};
  }

  private linksField(raw: unknown): { links?: EvidenceLink[] } {
    const links = sanitizeLinks(raw, () => crypto.randomUUID());
    return links.length ? { links } : {};
  }

  createSession(input: EvidenceSessionInput): EvidenceSession {
    // A tarefa é opcional: só a publicação no Jira exige uma chave. Sem ela a pasta vira "sem-tarefa/AAAAMMDD-HHMMSS".
    const task = text(input.task, 120) ?? '';
    let now = this.deps.now?.() ?? new Date();
    let id = buildSessionId(task, now);
    // Duas sessões da mesma tarefa no mesmo segundo (ex.: reexecução) não podem dividir a pasta.
    while (fs.existsSync(this.dirOf(id))) {
      now = new Date(now.getTime() + 1000);
      id = buildSessionId(task, now);
    }
    const iso = now.toISOString();
    const session: EvidenceSession = {
      id,
      task,
      title: text(input.title, 200) ?? (task || `Evidência de ${now.toLocaleString('pt-BR')}`),
      kind: input.kind === 'qa' ? 'qa' : 'dev',
      tester: text(input.tester, 80),
      environment: text(input.environment, 500),
      objective: text(input.objective, 4000),
      precondition: text(input.precondition, 4000),
      cycleKey: cycleKeyOf(input.cycleKey),
      ...this.linksField(input.links),
      ...this.checklistField(input.checklist),
      steps: [],
      videos: [],
      createdAt: iso,
      updatedAt: iso
    };
    return runSessionCreationTransaction(
      () => {
        fs.mkdirSync(this.dirOf(id), { recursive: true });
        return this.write(session);
      },
      () => this.deleteSession(id)
    );
  }

  get(id: string): EvidenceSession {
    const file = path.join(this.dirOf(id), SESSION_FILE);
    if (!fs.existsSync(file)) throw new Error('Sessão não encontrada.');
    return JSON.parse(fs.readFileSync(file, 'utf-8')) as EvidenceSession;
  }

  list(): EvidenceSessionListItem[] {
    const root = this.deps.rootDir;
    if (!fs.existsSync(root)) return [];
    const items: EvidenceSessionListItem[] = [];
    for (const taskDir of fs.readdirSync(root, { withFileTypes: true })) {
      if (!taskDir.isDirectory()) continue;
      for (const sessionDir of fs.readdirSync(path.join(root, taskDir.name), { withFileTypes: true })) {
        if (!sessionDir.isDirectory()) continue;
        try {
          const s = this.get(`${taskDir.name}__${sessionDir.name}`);
          items.push({
            id: s.id,
            task: s.task,
            title: s.title,
            kind: s.kind,
            createdAt: s.createdAt,
            stepCount: s.steps.length,
            failed: s.steps.filter((x) => x.result === 'failed').length,
            videoCount: s.videos.length,
            ...(fs.existsSync(path.join(root, taskDir.name, sessionDir.name, SPIKE_FILE)) ? { hasSpike: true } : {})
          });
        } catch {
          // pasta que não é uma sessão: ignora
        }
      }
    }
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  createReplaySession(id: string): EvidenceSession {
    const source = this.get(id);
    return this.createSession({
      task: source.task,
      title: `${source.title} (reexecução)`,
      kind: source.kind,
      tester: source.tester,
      environment: source.environment,
      objective: source.objective,
      precondition: source.precondition,
      cycleKey: source.cycleKey,
      checklist: source.checklist?.map((c) => ({ ...c, done: false })),
      links: source.links
    });
  }

  updateSession(id: string, patch: Partial<EvidenceSessionInput>): EvidenceSession {
    const session = this.get(id);
    if (patch.task !== undefined) session.task = text(patch.task, 120) ?? '';
    if (patch.title !== undefined) session.title = text(patch.title, 200) ?? (session.task || 'Evidência sem título');
    if (patch.kind !== undefined && (patch.kind === 'qa' || patch.kind === 'dev')) session.kind = patch.kind;
    if (patch.tester !== undefined) session.tester = text(patch.tester, 80);
    if (patch.environment !== undefined) session.environment = text(patch.environment, 500);
    if (patch.objective !== undefined) session.objective = text(patch.objective, 4000);
    if (patch.precondition !== undefined) session.precondition = text(patch.precondition, 4000);
    if (patch.cycleKey !== undefined) session.cycleKey = cycleKeyOf(patch.cycleKey);
    if (patch.checklist !== undefined) {
      const checklist = sanitizeChecklist(patch.checklist, () => crypto.randomUUID());
      if (checklist.length) session.checklist = checklist;
      else delete session.checklist;
    }
    if (patch.links !== undefined) {
      const links = sanitizeLinks(patch.links, () => crypto.randomUUID());
      if (links.length) session.links = links;
      else delete session.links;
    }
    return this.write(session);
  }

  deleteSession(id: string): void {
    const dir = this.dirOf(id);
    fs.rmSync(dir, { recursive: true, force: true });
    const parent = path.dirname(dir);
    if (fs.existsSync(parent) && fs.readdirSync(parent).length === 0) fs.rmdirSync(parent);
  }
}
