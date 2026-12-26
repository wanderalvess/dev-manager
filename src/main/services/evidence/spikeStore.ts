import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { SPIKE_FILE, applySpikeInput, emptySpikeDocument, sanitizeSpikeInput, type SpikeDocument } from '../../../shared/spikeDocument';
import type { EvidenceServiceDeps } from './dependencies';
import type { EvidenceSessionStore } from './sessionStore';
import { writeUserFileSync } from '../../utils/atomicWrite';

export interface SpikeListItem {
  sessionId: string;
  issueKey?: string;
  title: string;
  verdict?: SpikeDocument['verdict'];
  updatedAt: string;
}

/**
 * Guarda o documento de Spike em `spike.json`, na pasta da sessão de evidência a que ele pertence.
 * A sessão não muda: quem não tem `spike.json` continua sendo só uma sessão `dev` ou `qa`.
 */
export class SpikeStore {
  constructor(
    private readonly sessions: EvidenceSessionStore,
    private readonly deps: Pick<EvidenceServiceDeps, 'now'>
  ) {}

  private fileOf(sessionId: string): string {
    return path.join(this.sessions.getSessionDir(sessionId), SPIKE_FILE);
  }

  private nowIso(): string {
    return (this.deps.now?.() ?? new Date()).toISOString();
  }

  private write(doc: SpikeDocument): SpikeDocument {
    doc.updatedAt = this.nowIso();
    writeUserFileSync(this.fileOf(doc.sessionId), JSON.stringify(doc, null, 2), 'o documento de Spike');
    return doc;
  }

  exists(sessionId: string): boolean {
    return fs.existsSync(this.fileOf(sessionId));
  }

  get(sessionId: string): SpikeDocument {
    const file = this.fileOf(sessionId);
    if (!fs.existsSync(file)) throw new Error('Esta sessão não tem documento de Spike.');
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
    } catch {
      throw new Error(`O arquivo ${SPIKE_FILE} desta sessão está corrompido. Como resolver: restaure o arquivo de um backup ou apague-o para criar o documento de novo.`);
    }
    // Relê pelo mesmo filtro da gravação: arquivo editado à mão não quebra a tela.
    const base = emptySpikeDocument(sessionId, '', this.nowIso());
    const stored = (raw ?? {}) as Partial<SpikeDocument>;
    const doc = applySpikeInput(base, sanitizeSpikeInput(raw, () => crypto.randomUUID()));
    if (typeof stored.createdAt === 'string') doc.createdAt = stored.createdAt;
    if (typeof stored.updatedAt === 'string') doc.updatedAt = stored.updatedAt;
    const published = stored.published;
    if (published && typeof published.at === 'string' && typeof published.issueKey === 'string') doc.published = { at: published.at, issueKey: published.issueKey };
    return doc;
  }

  /** Cria o documento para uma sessão que já existe. Recusa se ela já tiver um. */
  create(sessionId: string, input: unknown): SpikeDocument {
    const session = this.sessions.get(sessionId);
    if (this.exists(sessionId)) throw new Error('Esta sessão já tem um documento de Spike.');
    const clean = sanitizeSpikeInput(input, () => crypto.randomUUID());
    const doc = applySpikeInput(emptySpikeDocument(sessionId, session.title, this.nowIso()), clean);
    if (!doc.title) doc.title = session.title;
    return this.write(doc);
  }

  update(sessionId: string, patch: unknown): SpikeDocument {
    const doc = applySpikeInput(this.get(sessionId), sanitizeSpikeInput(patch, () => crypto.randomUUID()));
    if (!doc.title) doc.title = this.sessions.get(sessionId).title;
    return this.write(doc);
  }

  /** Registra a publicação no Jira. Não passa pela limpeza da entrada: quem chama é só o serviço. */
  markPublished(sessionId: string, issueKey: string): SpikeDocument {
    const doc = this.get(sessionId);
    doc.published = { at: this.nowIso(), issueKey };
    return this.write(doc);
  }

  /** Apaga só o documento; a sessão de evidência e os prints ficam. */
  remove(sessionId: string): void {
    fs.rmSync(this.fileOf(sessionId), { force: true });
  }

  list(): SpikeListItem[] {
    const items: SpikeListItem[] = [];
    for (const session of this.sessions.list()) {
      if (!this.exists(session.id)) continue;
      try {
        const doc = this.get(session.id);
        items.push({ sessionId: doc.sessionId, issueKey: doc.issueKey, title: doc.title, verdict: doc.verdict, updatedAt: doc.updatedAt });
      } catch {
        // spike.json ilegível: não derruba a lista; o erro aparece ao abrir.
      }
    }
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}
