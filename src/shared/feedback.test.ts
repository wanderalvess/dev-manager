import { describe, expect, it } from 'vitest';
import {
  FEEDBACK_MAX_TEXT,
  FEEDBACK_PROMPT_MIN_DAYS,
  FEEDBACK_PROMPT_MIN_RUNS,
  buildFeedbackEntry,
  buildFeedbackWebhookPayload,
  normalizeFeedbackStore,
  sanitizeFeedbackInput,
  selectTestimonials,
  shouldPromptFeedback
} from './feedback';

const NOW = new Date('2026-12-09T12:00:00Z');
const input = (extra: Record<string, unknown> = {}) => ({ rating: 5, module: 'git', text: 'Muito bom', allowTestimonial: false, ...extra });

describe('sanitizeFeedbackInput', () => {
  it('aceita nota de 1 a 5 inteira e texto não vazio', () => {
    expect(sanitizeFeedbackInput(input())).toMatchObject({ rating: 5, module: 'git', text: 'Muito bom' });
    for (const rating of [0, 6, 2.5, '3x', null, undefined]) expect(sanitizeFeedbackInput(input({ rating }))).toBeNull();
    expect(sanitizeFeedbackInput(input({ text: '   ' }))).toBeNull();
    expect(sanitizeFeedbackInput(null)).toBeNull();
  });

  it('módulo desconhecido vira "general" e o texto é limitado', () => {
    expect(sanitizeFeedbackInput(input({ module: 'qualquer-coisa' }))?.module).toBe('general');
    expect(sanitizeFeedbackInput(input({ text: 'a'.repeat(FEEDBACK_MAX_TEXT + 50) }))?.text).toHaveLength(FEEDBACK_MAX_TEXT);
  });

  it('descarta o nome quando não há autorização', () => {
    const r = sanitizeFeedbackInput(input({ authorName: 'Maria', allowTestimonial: false }));
    expect(r?.authorName).toBeUndefined();
    expect(sanitizeFeedbackInput(input({ authorName: ' Maria ', allowTestimonial: true }))?.authorName).toBe('Maria');
  });

  it('só envia ao webhook quando pedido explicitamente', () => {
    expect(sanitizeFeedbackInput(input())?.sendToWebhook).toBe(false);
    expect(sanitizeFeedbackInput(input({ sendToWebhook: 'true' }))?.sendToWebhook).toBe(false);
    expect(sanitizeFeedbackInput(input({ sendToWebhook: true }))?.sendToWebhook).toBe(true);
  });
});

describe('nome só com autorização', () => {
  it('a entrada sem autorização nunca carrega nome, mesmo que o nome seja passado', () => {
    const entry = buildFeedbackEntry({ ...input(), authorName: 'Maria' } as never, 'a', NOW, false);
    expect(entry.authorName).toBeUndefined();
    expect(JSON.stringify(entry)).not.toContain('Maria');
  });

  it('o webhook não leva o nome sem autorização, em nenhuma plataforma', () => {
    const entry = buildFeedbackEntry({ ...input(), authorName: 'Maria' } as never, 'a', NOW, true);
    for (const platform of ['generic', 'slack', 'discord', 'teams'] as const) {
      expect(buildFeedbackWebhookPayload(platform, entry, 'Git')).not.toContain('Maria');
    }
  });

  it('com autorização o nome vai no webhook e no depoimento', () => {
    const entry = buildFeedbackEntry({ ...input(), allowTestimonial: true, authorName: 'Maria' } as never, 'a', NOW, true);
    expect(buildFeedbackWebhookPayload('slack', entry, 'Git')).toContain('Maria');
    expect(selectTestimonials([entry])).toEqual([expect.objectContaining({ authorName: 'Maria' })]);
  });
});

describe('selectTestimonials', () => {
  it('só entra o que tem autorização e nome', () => {
    const base = { ...input(), sendToWebhook: false };
    const entries = [
      buildFeedbackEntry(base as never, '1', NOW, false),
      buildFeedbackEntry({ ...base, allowTestimonial: true } as never, '2', NOW, false), // autorizou, sem nome
      buildFeedbackEntry({ ...base, allowTestimonial: true, authorName: 'Ana' } as never, '3', NOW, false)
    ];
    expect(selectTestimonials(entries).map((t) => t.id)).toEqual(['3']);
  });
});

describe('normalizeFeedbackStore', () => {
  it('descarta entrada malformada (inclusive data inválida) e mantém o resto', () => {
    const store = normalizeFeedbackStore({
      entries: [{ id: 'ok', createdAt: NOW.toISOString(), rating: 4, module: 'git', text: 'bom', allowTestimonial: false }, { id: 'x' }, { id: 'bad', createdAt: 'ontem', rating: 4, module: 'git', text: 'bom' }, 7],
      lastAskedAt: NOW.toISOString(),
      runsAtLastAsk: 30
    });
    expect(store.entries.map((e) => e.id)).toEqual(['ok']);
    expect(store.runsAtLastAsk).toBe(30);
  });

  it('arquivo vazio ou corrompido vira um histórico vazio', () => {
    expect(normalizeFeedbackStore(null).entries).toEqual([]);
    expect(normalizeFeedbackStore('lixo').entries).toEqual([]);
  });
});

describe('shouldPromptFeedback', () => {
  const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

  it('pela primeira vez só depois de uso suficiente', () => {
    expect(shouldPromptFeedback({}, FEEDBACK_PROMPT_MIN_RUNS - 1, NOW)).toBe(false);
    expect(shouldPromptFeedback({}, FEEDBACK_PROMPT_MIN_RUNS, NOW)).toBe(true);
  });

  it('depois exige os dois: dias desde o último pedido e usos novos', () => {
    const state = { lastAskedAt: daysAgo(FEEDBACK_PROMPT_MIN_DAYS), runsAtLastAsk: 30 };
    expect(shouldPromptFeedback(state, 30 + FEEDBACK_PROMPT_MIN_RUNS, NOW)).toBe(true);
    expect(shouldPromptFeedback(state, 30 + FEEDBACK_PROMPT_MIN_RUNS - 1, NOW)).toBe(false); // poucos usos novos
    expect(shouldPromptFeedback({ ...state, lastAskedAt: daysAgo(FEEDBACK_PROMPT_MIN_DAYS - 1) }, 500, NOW)).toBe(false); // pouco tempo
  });

  it('data inválida cai na regra da primeira vez', () => {
    expect(shouldPromptFeedback({ lastAskedAt: 'ontem' }, FEEDBACK_PROMPT_MIN_RUNS, NOW)).toBe(true);
  });
});
