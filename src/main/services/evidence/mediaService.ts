import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { isValidEvidenceFileName, type EvidenceSession } from '../../../shared/evidenceTypes';
import type { EvidenceServiceDeps } from './dependencies';
import { VIDEO_EXTENSIONS, videoExtensionOf } from './evidenceUtils';
import { findEvidenceStep } from './stepService';
import type { EvidenceSessionStore } from './sessionStore';

export class EvidenceMediaService {
  constructor(private readonly sessions: EvidenceSessionStore, private readonly deps: EvidenceServiceDeps) {}

  dropVideo(session: EvidenceSession, name: string | undefined): void {
    if (!name || !isValidEvidenceFileName(name)) return;
    fs.rmSync(path.join(this.sessions.getSessionDir(session.id), name), { force: true });
    session.videos = session.videos.filter((v) => v !== name);
  }

  removeVideo(id: string, stepId: string): EvidenceSession {
    const session = this.sessions.get(id);
    const step = findEvidenceStep(session, stepId);
    this.dropVideo(session, step.video);
    delete step.video;
    return this.sessions.write(session);
  }

  saveVideo(id: string, data: Buffer): EvidenceSession {
    if (!data.length) throw new Error('Gravação vazia.');
    const session = this.sessions.get(id);
    const ext = videoExtensionOf(data);
    const dir = this.sessions.getSessionDir(id);
    // Primeiro número livre: com gravações apagadas, "total + 1" poderia cair num arquivo que ainda existe e sobrescrevê-lo
    const baseOf = (k: number) => `video-${String(k).padStart(2, '0')}`;
    const taken = (k: number) => VIDEO_EXTENSIONS.some((e) => session.videos.includes(`${baseOf(k)}.${e}`) || fs.existsSync(path.join(dir, `${baseOf(k)}.${e}`)));
    let n = session.videos.length + 1;
    while (taken(n)) n++;
    const num = String(n).padStart(2, '0');
    const name = `video-${num}.${ext}`;
    fs.writeFileSync(path.join(this.sessions.getSessionDir(id), name), data);
    session.videos.push(name);
    session.steps.push({
      id: crypto.randomUUID(),
      title: `Gravação ${num}`,
      result: 'pending',
      video: name,
      createdAt: (this.deps.now?.() ?? new Date()).toISOString()
    });
    return this.sessions.write(session);
  }

  getImageDataUrl(id: string, name: string): string | null {
    if (!isValidEvidenceFileName(name)) return null;
    const file = path.join(this.sessions.getSessionDir(id), name);
    return fs.existsSync(file) ? `data:image/png;base64,${fs.readFileSync(file).toString('base64')}` : null;
  }

  getVideoDataUrl(id: string, name: string): string | null {
    const ext = VIDEO_EXTENSIONS.find((e) => name.toLowerCase().endsWith(`.${e}`));
    if (!isValidEvidenceFileName(name) || !ext) return null;
    const file = path.join(this.sessions.getSessionDir(id), name);
    return fs.existsSync(file) ? `data:video/${ext};base64,${fs.readFileSync(file).toString('base64')}` : null;
  }

  replaceImage(id: string, name: string, png: Buffer): boolean {
    if (!isValidEvidenceFileName(name) || !name.toLowerCase().endsWith('.png')) return false;
    const file = path.join(this.sessions.getSessionDir(id), name);
    if (!fs.existsSync(file)) return false;
    fs.writeFileSync(file, png);
    return true;
  }
}
