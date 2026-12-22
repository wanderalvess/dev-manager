// Suporte e feedback do Hub Manager: a pessoa descreve o que precisa e a mensagem chega por webhook ao espaço do Google Chat de quem mantém o app.
// Sem status nem histórico por enquanto. O destino fica isolado no SupportTicketService para depois virar Jira.

import { APP_MODULE_IDS } from './appModules';

export const SUPPORT_GENERAL_MODULE = 'general';
export const SUPPORT_MAX_TITLE = 120;
export const SUPPORT_MAX_DESCRIPTION = 2500;
export const SUPPORT_MAX_NAME = 80;
export const SUPPORT_MAX_CONTACT = 120;

export const SUPPORT_TICKET_TYPES = [
  { id: 'bug', label: 'Erro', hint: 'Algo não funcionou', icon: '🐞' },
  { id: 'question', label: 'Dúvida', hint: 'Como faço isto?', icon: '❓' },
  { id: 'idea', label: 'Sugestão', hint: 'Uma ideia de melhoria', icon: '💡' },
  { id: 'feedback', label: 'Feedback', hint: 'O que achou do Hub', icon: '⭐' }
] as const;

export type SupportTicketType = (typeof SUPPORT_TICKET_TYPES)[number]['id'];

export interface SupportTicketInput {
  type: SupportTicketType;
  module: string;
  /** Obrigatório, menos no feedback. */
  title?: string;
  description: string;
  /** Obrigatório, menos no feedback, que pode ser anônimo. */
  name?: string;
  /** Nota de 1 a 5, só no feedback. */
  rating?: number;
  /** E-mail ou usuário do chat, se a resposta deve ir para outro lugar. */
  contact?: string;
  /** Leva a versão do Hub e a do sistema operacional. */
  includeEnvironment: boolean;
}

export interface SupportAuthor {
  name: string;
  contact: string;
}

export interface SupportEnvironment {
  appVersion: string;
  system: string;
}

/** O que a tela precisa antes de abrir: se há destino e o que iria junto. */
export interface SupportTicketState {
  available: boolean;
  environment: SupportEnvironment;
  /** Nome e e-mail do Git desta máquina, só para preencher o formulário (a pessoa vê e pode trocar). */
  suggestedAuthor?: SupportAuthor;
}

export interface SupportTicketResult {
  protocol: string;
}

const clean = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const cleanLine = (value: unknown, max: number): string => clean(typeof value === 'string' ? value.replace(/\s+/g, ' ') : value, max);

/** Valida o que veio de fora (IPC/REST). Devolve `null` quando falta algo obrigatório para o tipo. */
export function sanitizeSupportTicketInput(raw: unknown): SupportTicketInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const type = SUPPORT_TICKET_TYPES.find((t) => t.id === r.type)?.id;
  const title = cleanLine(r.title, SUPPORT_MAX_TITLE);
  const description = clean(r.description, SUPPORT_MAX_DESCRIPTION);
  const name = cleanLine(r.name, SUPPORT_MAX_NAME);
  if (!type || !description) return null;
  const contact = cleanLine(r.contact, SUPPORT_MAX_CONTACT);
  const module = (APP_MODULE_IDS as readonly unknown[]).includes(r.module) ? (r.module as string) : SUPPORT_GENERAL_MODULE;
  const base = { type, module, description, includeEnvironment: r.includeEnvironment === true };
  const author = name ? { name, ...(contact ? { contact } : {}) } : {};
  if (type === 'feedback') {
    const rating = Number(r.rating);
    return Number.isInteger(rating) && rating >= 1 && rating <= 5 ? { ...base, rating, ...author } : null;
  }
  return title && name ? { ...base, title, ...author } : null;
}

/** Só aceita webhook de espaço do Google Chat: a URL carrega a chave e não pode virar um POST para qualquer lugar. */
export function isGoogleChatWebhookUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.host === 'chat.googleapis.com' &&
      !url.username &&
      /^\/v1\/spaces\/[^/]+\/messages$/.test(url.pathname) &&
      !!url.searchParams.get('key') &&
      !!url.searchParams.get('token')
    );
  } catch {
    return false;
  }
}

/** Protocolo curto para a pessoa citar na conversa (ex.: HUB-20261222-9F3A). */
export function buildSupportProtocol(now: Date, random: string): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  return `HUB-${day}-${random.replace(/[^0-9a-z]/gi, '').slice(0, 4).toUpperCase()}`;
}

// No Google Chat, <users/all> menciona o espaço inteiro e <url|texto> vira link disfarçado.
const neutralize = (text: string): string => text.replace(/<(?=users\/|https?:|mailto:)/gi, '‹');

/** Mensagem de texto do Google Chat (o webhook de entrada não aceita anexos). */
export function buildSupportTicketMessage(
  ticket: SupportTicketInput,
  protocol: string,
  moduleLabel: string,
  environment: SupportEnvironment
): string {
  const type = SUPPORT_TICKET_TYPES.find((t) => t.id === ticket.type) ?? SUPPORT_TICKET_TYPES[0];
  const stars = '★'.repeat(ticket.rating ?? 0).padEnd(5, '☆');
  const lines = [
    `${type.icon} *${type.label}* · ${protocol}`,
    ticket.type === 'feedback' ? stars : `*${neutralize(ticket.title ?? '')}*`,
    '',
    neutralize(ticket.description),
    '',
    `Tela: ${moduleLabel}`,
    ticket.name ? `De: ${neutralize(ticket.name)}${ticket.contact ? ` (${neutralize(ticket.contact)})` : ''}` : 'De: não se identificou'
  ];
  if (ticket.includeEnvironment) lines.push(`Hub ${environment.appVersion} · ${environment.system}`);
  return lines.join('\n');
}
