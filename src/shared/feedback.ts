// Feedback e depoimentos dentro do app (épico #11, issue #16).
//
// Privacidade: o feedback fica na máquina. Nada sai sem ação explícita (webhook marcado na hora do envio) e o
// nome só existe quando a própria pessoa autoriza o comentário como depoimento. Sem autorização, nenhum nome
// é guardado nem enviado.

import { APP_MODULE_IDS } from './appModules';
import type { BackupWebhookConfig } from './types';

export const FEEDBACK_SCHEMA_VERSION = 1;
export const FEEDBACK_MAX_TEXT = 2000;
export const FEEDBACK_MAX_NAME = 80;
export const FEEDBACK_MAX_ENTRIES = 200;

/** Módulo "geral" para quem comenta o Hub como um todo; os demais são os ids de página (appModules). */
export const FEEDBACK_GENERAL_MODULE = 'general';
export const FEEDBACK_MODULE_IDS: readonly string[] = [FEEDBACK_GENERAL_MODULE, ...APP_MODULE_IDS];

/** Pedido leve: só depois de N usos e X dias, e de novo só depois de N usos novos e X dias (os dois valem). */
export const FEEDBACK_PROMPT_MIN_RUNS = 25;
export const FEEDBACK_PROMPT_MIN_DAYS = 14;

export interface FeedbackInput {
  rating: number;
  module: string;
  text: string;
  /** "Autorizo usar este comentário como depoimento, com meu nome". */
  allowTestimonial: boolean;
  /** Só é guardado quando `allowTestimonial` é verdadeiro. */
  authorName?: string;
  /** Envia também ao webhook configurado. Padrão: não. */
  sendToWebhook?: boolean;
}

export interface FeedbackEntry {
  id: string;
  createdAt: string;
  rating: 1 | 2 | 3 | 4 | 5;
  module: string;
  text: string;
  allowTestimonial: boolean;
  /** Ausente sem autorização. */
  authorName?: string;
  /** Foi enviado a um webhook (a cópia lá fora não some quando a local é apagada). */
  sentToWebhook: boolean;
}

export interface FeedbackPromptState {
  /** Última vez que o pedido apareceu ou que a pessoa enviou feedback (ISO). */
  lastAskedAt?: string;
  /** Total de usos no momento desse pedido. */
  runsAtLastAsk?: number;
}

export interface FeedbackStore extends FeedbackPromptState {
  schemaVersion: typeof FEEDBACK_SCHEMA_VERSION;
  entries: FeedbackEntry[];
}

/** O que a interface precisa para abrir a tela de feedback. */
export interface FeedbackState {
  /** Do mais novo para o mais antigo. */
  entries: FeedbackEntry[];
  /** Nome do webhook de feedback configurado e ligado; `null` quando não há (o envio fica indisponível). */
  webhookName: string | null;
}

export interface FeedbackSubmitResult {
  entry: FeedbackEntry;
  /** `sent` falso com `error` quando o webhook falhou; o feedback continua salvo na máquina. */
  webhook?: { sent: boolean; error?: string };
}

/** Depoimento autorizado: o único formato de feedback que pode entrar no relatório consolidado. */
export interface Testimonial {
  id: string;
  createdAt: string;
  rating: number;
  module: string;
  text: string;
  authorName: string;
}

const clean = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Valida o que veio de fora (IPC/REST). Devolve `null` quando a nota ou o texto não servem. */
export function sanitizeFeedbackInput(raw: unknown): FeedbackInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const rating = Number(r.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  const text = clean(r.text, FEEDBACK_MAX_TEXT);
  if (!text) return null;
  const module = typeof r.module === 'string' && FEEDBACK_MODULE_IDS.includes(r.module) ? r.module : FEEDBACK_GENERAL_MODULE;
  const allowTestimonial = r.allowTestimonial === true;
  const authorName = allowTestimonial ? clean(r.authorName, FEEDBACK_MAX_NAME) : '';
  return {
    rating,
    module,
    text,
    allowTestimonial,
    ...(authorName ? { authorName } : {}),
    sendToWebhook: r.sendToWebhook === true
  };
}

/** Cria a entrada local. Sem autorização (ou sem nome informado) a entrada não carrega nome nenhum. */
export function buildFeedbackEntry(input: FeedbackInput, id: string, now: Date, sentToWebhook: boolean): FeedbackEntry {
  const authorName = input.allowTestimonial ? input.authorName?.trim() : undefined;
  return {
    id,
    createdAt: now.toISOString(),
    rating: input.rating as FeedbackEntry['rating'],
    module: input.module,
    text: input.text,
    allowTestimonial: input.allowTestimonial,
    ...(authorName ? { authorName } : {}),
    sentToWebhook
  };
}

/** Só o que tem autorização e nome: é isso que o relatório consolidado pode levar. */
export function selectTestimonials(entries: readonly FeedbackEntry[]): Testimonial[] {
  return entries
    .filter((e) => e.allowTestimonial && !!e.authorName)
    .map((e) => ({ id: e.id, createdAt: e.createdAt, rating: e.rating, module: e.module, text: e.text, authorName: e.authorName as string }));
}

/** Normaliza o arquivo lido do disco (descarta entrada malformada e limita o tamanho do histórico). */
export function normalizeFeedbackStore(raw: unknown): FeedbackStore {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const entries = (Array.isArray(r.entries) ? r.entries : []).flatMap((item): FeedbackEntry[] => {
    const input = sanitizeFeedbackInput(item);
    const e = item as Record<string, unknown>;
    if (!input || typeof e.id !== 'string' || typeof e.createdAt !== 'string' || !Number.isFinite(Date.parse(e.createdAt))) return [];
    return [{ ...buildFeedbackEntry(input, e.id, new Date(e.createdAt), e.sentToWebhook === true), createdAt: e.createdAt }];
  });
  const runs = Number(r.runsAtLastAsk);
  return {
    schemaVersion: FEEDBACK_SCHEMA_VERSION,
    entries: entries.slice(-FEEDBACK_MAX_ENTRIES),
    ...(typeof r.lastAskedAt === 'string' ? { lastAskedAt: r.lastAskedAt } : {}),
    ...(Number.isFinite(runs) ? { runsAtLastAsk: runs } : {})
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Hora de pedir feedback? Só com a contagem de uso ligada e depois de uso suficiente. A primeira vez pede
 * `FEEDBACK_PROMPT_MIN_RUNS` usos; as seguintes, o mesmo tanto de usos novos e `FEEDBACK_PROMPT_MIN_DAYS` dias
 * desde o último pedido ou envio.
 */
export function shouldPromptFeedback(state: FeedbackPromptState, totalRuns: number, now: Date): boolean {
  if (!state.lastAskedAt) return totalRuns >= FEEDBACK_PROMPT_MIN_RUNS;
  const last = Date.parse(state.lastAskedAt);
  if (!Number.isFinite(last)) return totalRuns >= FEEDBACK_PROMPT_MIN_RUNS;
  const daysSince = (now.getTime() - last) / DAY_MS;
  const newRuns = totalRuns - (state.runsAtLastAsk ?? 0);
  return daysSince >= FEEDBACK_PROMPT_MIN_DAYS && newRuns >= FEEDBACK_PROMPT_MIN_RUNS;
}

const stars = (n: number): string => '★'.repeat(n) + '☆'.repeat(5 - n);

/**
 * Corpo do webhook, no mesmo formato por plataforma dos webhooks de backup. Leva nota, módulo e texto; o nome só vai
 * quando a pessoa autorizou o depoimento.
 */
export function buildFeedbackWebhookPayload(
  platform: BackupWebhookConfig['platform'],
  entry: FeedbackEntry,
  moduleLabel: string
): string {
  const author = entry.allowTestimonial && entry.authorName ? ` — ${entry.authorName}` : '';
  const summary = `💬 Feedback ${stars(entry.rating)} (${moduleLabel})${author}: ${entry.text}`;
  switch (platform) {
    case 'slack':
      return JSON.stringify({ text: summary });
    case 'discord':
      return JSON.stringify({ content: summary });
    case 'teams':
      return JSON.stringify({
        '@type': 'MessageCard',
        '@context': 'http://schema.org/extensions',
        themeColor: '2EB67D',
        title: `Feedback do Hub Manager — ${moduleLabel}`,
        text: summary
      });
    case 'generic':
    default:
      return JSON.stringify({
        type: 'feedback',
        createdAt: entry.createdAt,
        rating: entry.rating,
        module: entry.module,
        text: entry.text,
        testimonialAllowed: entry.allowTestimonial,
        ...(entry.allowTestimonial && entry.authorName ? { authorName: entry.authorName } : {})
      });
  }
}
