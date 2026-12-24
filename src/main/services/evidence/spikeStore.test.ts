import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SPIKE_FILE } from '../../../shared/spikeDocument';
import type { EvidenceServiceDeps } from './dependencies';
import { EvidenceSessionStore } from './sessionStore';
import { SpikeStore } from './spikeStore';

describe('SpikeStore', () => {
  let root: string;
  let sessions: EvidenceSessionStore;
  let store: SpikeStore;
  let clock: Date;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'spike-store-'));
    clock = new Date('2026-12-23T10:00:00.000Z');
    const deps = { rootDir: root, now: () => clock } as unknown as EvidenceServiceDeps;
    sessions = new EvidenceSessionStore(deps);
    store = new SpikeStore(sessions, deps);
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  const newSession = (task = 'EXEMPLO-9') => sessions.createSession({ task, title: 'Estudo do campo X', kind: 'dev' });

  it('cria o documento na pasta da sessão, com o título dela', () => {
    const session = newSession();
    const doc = store.create(session.id, { issueKey: 'exemplo-9', hoursPlanned: 20 });
    expect(doc).toMatchObject({ version: 1, sessionId: session.id, title: 'Estudo do campo X', issueKey: 'EXEMPLO-9', hoursPlanned: 20 });
    expect(fs.existsSync(path.join(sessions.getSessionDir(session.id), SPIKE_FILE))).toBe(true);
    expect(store.exists(session.id)).toBe(true);
  });

  it('recusa um segundo documento e sessão que não existe', () => {
    const session = newSession();
    store.create(session.id, {});
    expect(() => store.create(session.id, {})).toThrow('já tem um documento de Spike');
    expect(() => store.create('NADA__20260101-000000', {})).toThrow('Sessão não encontrada');
    expect(() => store.get('../fora__20260101-000000')).toThrow('Sessão inválida');
  });

  it('atualiza só o que foi enviado e não mexe na sessão', () => {
    const session = newSession();
    store.create(session.id, { headline: 'Primeira' });
    const before = fs.readFileSync(path.join(sessions.getSessionDir(session.id), 'session.json'), 'utf-8');
    clock = new Date('2026-12-23T11:00:00.000Z');
    const doc = store.update(session.id, { verdict: 'unproven', questions: [{ text: 'É atômico?', status: 'unverified' }] });
    expect(doc.headline).toBe('Primeira');
    expect(doc.verdict).toBe('unproven');
    expect(doc.questions[0].id).toBeTruthy();
    expect(doc.createdAt).toBe('2026-12-23T10:00:00.000Z');
    expect(doc.updatedAt).toBe('2026-12-23T11:00:00.000Z');
    expect(store.get(session.id)).toEqual(doc);
    expect(fs.readFileSync(path.join(sessions.getSessionDir(session.id), 'session.json'), 'utf-8')).toBe(before);
  });

  it('título apagado volta a ser o da sessão', () => {
    const session = newSession();
    store.create(session.id, { title: 'Outro' });
    expect(store.update(session.id, { title: '  ' }).title).toBe('Estudo do campo X');
  });

  it('relê arquivo editado à mão sem quebrar e avisa quando está corrompido', () => {
    const session = newSession();
    store.create(session.id, {});
    const file = path.join(sessions.getSessionDir(session.id), SPIKE_FILE);
    fs.writeFileSync(file, JSON.stringify({ verdict: 'inventado', findings: 'texto', title: 'Editado' }), 'utf-8');
    expect(store.get(session.id)).toMatchObject({ title: 'Editado', findings: [], questions: [] });
    expect(store.get(session.id).verdict).toBeUndefined();
    fs.writeFileSync(file, '{ quebrado', 'utf-8');
    expect(() => store.get(session.id)).toThrow('Como resolver');
  });

  it('lista só as sessões que têm Spike, da mais recente para a mais antiga', () => {
    const a = newSession('EXEMPLO-1');
    clock = new Date('2026-12-23T10:05:00.000Z');
    const b = newSession('EXEMPLO-2');
    newSession('EXEMPLO-3');
    store.create(a.id, {});
    clock = new Date('2026-12-23T10:10:00.000Z');
    store.create(b.id, { verdict: 'blocked' });
    expect(store.list().map((i) => i.sessionId)).toEqual([b.id, a.id]);
    expect(Object.fromEntries(sessions.list().map((i) => [i.task, !!i.hasSpike]))).toEqual({ 'EXEMPLO-1': true, 'EXEMPLO-2': true, 'EXEMPLO-3': false });
    expect(store.list()[0].verdict).toBe('blocked');
  });

  it('remover apaga o documento e deixa a sessão', () => {
    const session = newSession();
    store.create(session.id, {});
    store.remove(session.id);
    expect(store.exists(session.id)).toBe(false);
    expect(sessions.get(session.id).id).toBe(session.id);
    expect(() => store.get(session.id)).toThrow('não tem documento de Spike');
  });
});
