import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { BackupWebhookConfig } from '../../shared/types';
import { FeedbackService } from './FeedbackService';

let dir: string;
let now: Date;
const state = { webhookId: undefined as string | undefined, hooks: [] as BackupWebhookConfig[], runs: 0, usageEnabled: true };

const hook = (extra: Partial<BackupWebhookConfig> = {}): BackupWebhookConfig => ({
  id: 'h1',
  name: 'Time QA',
  endpointUrl: 'https://example.invalid/hook',
  enabled: true,
  platform: 'slack',
  ...extra
});

function make(send = vi.fn().mockResolvedValue(undefined)) {
  const service = new FeedbackService(
    { getSettings: () => ({ feedbackWebhookId: state.webhookId, backupWebhooks: state.hooks }) },
    { getSummary: () => ({ enabled: state.usageEnabled, totalRuns: state.runs }) },
    { dir, now: () => now, send }
  );
  return { service, send };
}

const valid = (extra: Record<string, unknown> = {}) => ({ rating: 4, module: 'git', text: 'Ajudou muito', allowTestimonial: false, ...extra });
const file = () => JSON.parse(fs.readFileSync(path.join(dir, 'feedback.json'), 'utf-8'));

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-'));
  now = new Date('2026-12-09T12:00:00Z');
  Object.assign(state, { webhookId: undefined, hooks: [], runs: 0, usageEnabled: true });
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('FeedbackService.submit', () => {
  it('guarda localmente e não manda nada para fora por padrão', async () => {
    state.webhookId = 'h1';
    state.hooks = [hook()];
    const { service, send } = make();
    const r = await service.submit(valid());
    expect(r.webhook).toBeUndefined();
    expect(send).not.toHaveBeenCalled();
    expect(service.list()).toHaveLength(1);
    expect(file().entries[0]).toMatchObject({ rating: 4, text: 'Ajudou muito', sentToWebhook: false });
  });

  it('sem autorização, nenhum nome é gravado nem enviado', async () => {
    state.webhookId = 'h1';
    state.hooks = [hook()];
    const { service, send } = make();
    await service.submit(valid({ authorName: 'Maria Silva', sendToWebhook: true }));
    expect(fs.readFileSync(path.join(dir, 'feedback.json'), 'utf-8')).not.toContain('Maria');
    expect(send.mock.calls[0][1]).not.toContain('Maria');
    expect(service.getTestimonials()).toEqual([]);
  });

  it('com autorização, o nome fica e o comentário vira depoimento', async () => {
    const { service } = make();
    await service.submit(valid({ allowTestimonial: true, authorName: 'Maria Silva' }));
    expect(service.getTestimonials()).toEqual([expect.objectContaining({ authorName: 'Maria Silva', rating: 4 })]);
  });

  it('envia ao webhook só quando pedido e marca a entrada', async () => {
    state.webhookId = 'h1';
    state.hooks = [hook()];
    const { service, send } = make();
    const r = await service.submit(valid({ sendToWebhook: true }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(r.webhook).toEqual({ sent: true });
    expect(r.entry.sentToWebhook).toBe(true);
  });

  it('falha do webhook não perde o feedback', async () => {
    state.webhookId = 'h1';
    state.hooks = [hook()];
    const { service } = make(vi.fn().mockRejectedValue(new Error('HTTP 404')));
    const r = await service.submit(valid({ sendToWebhook: true }));
    expect(r.webhook).toEqual({ sent: false, error: 'HTTP 404' });
    expect(service.list()).toHaveLength(1);
    expect(service.list()[0].sentToWebhook).toBe(false);
  });

  it('pedir envio sem webhook configurado ou desligado é erro e não grava nada', async () => {
    const { service } = make();
    await expect(service.submit(valid({ sendToWebhook: true }))).rejects.toThrow(/webhook/i);
    state.webhookId = 'h1';
    state.hooks = [hook({ enabled: false })];
    await expect(service.submit(valid({ sendToWebhook: true }))).rejects.toThrow(/webhook/i);
    expect(service.list()).toEqual([]);
  });

  it('rejeita nota ou texto inválidos', async () => {
    const { service } = make();
    await expect(service.submit(valid({ rating: 9 }))).rejects.toThrow();
    await expect(service.submit(valid({ text: '  ' }))).rejects.toThrow();
  });
});

describe('FeedbackService: ver e apagar', () => {
  it('lista do mais novo para o mais antigo, apaga um e apaga tudo', async () => {
    const { service } = make();
    const a = await service.submit(valid({ text: 'primeiro' }));
    now = new Date(now.getTime() + 1000);
    await service.submit(valid({ text: 'segundo' }));
    expect(service.list().map((e) => e.text)).toEqual(['segundo', 'primeiro']);
    expect(service.remove(a.entry.id)).toBe(true);
    expect(service.remove('nao-existe')).toBe(false);
    expect(service.list().map((e) => e.text)).toEqual(['segundo']);
    service.clear();
    expect(service.list()).toEqual([]);
  });
});

describe('FeedbackService: pedido leve', () => {
  it('só pede depois de uso suficiente e com a contagem de uso ligada', () => {
    const { service } = make();
    state.runs = 5;
    expect(service.shouldAsk()).toBe(false);
    state.runs = 40;
    expect(service.shouldAsk()).toBe(true);
    state.usageEnabled = false;
    expect(service.shouldAsk()).toBe(false);
  });

  it('"agora não" e o envio adiam o próximo pedido', async () => {
    const { service } = make();
    state.runs = 40;
    service.dismissPrompt();
    expect(service.shouldAsk()).toBe(false);
    now = new Date(now.getTime() + 20 * 86_400_000);
    state.runs = 80;
    expect(service.shouldAsk()).toBe(true);
    await service.submit(valid());
    expect(service.shouldAsk()).toBe(false);
  });
});
