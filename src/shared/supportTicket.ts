// Chamados do Hub Manager: a pessoa descreve o problema e ele chega por webhook ao espaço do Google Chat de quem mantém o app.
// Sem status nem histórico por enquanto. O destino fica isolado no SupportTicketService para depois virar Jira.

import { APP_MODULE_IDS } from './appModules';

export const SUPPORT_GENERAL_MODULE = 'general';
export const SUPPORT_MAX_TITLE = 120;
export const SUPPORT_MAX_DESCRIPTION = 2500;
export const SUPPORT_MAX_NAME = 80;
export const SUPPORT_MAX_CONTACT = 120;

export const SUPPORT_TICKET_TYPES = [
  { id: 'bug', label: 'Erro', icon: '🐞' },
  { id: 'question', label: 'Dúvida', icon: '❓' },
  { id: 'idea', label: 'Sugestão', icon: '💡' }
] as const;

export type SupportTicketType = (typeof SUPPORT_TICKET_TYPES)[number]['id'];

export interface SupportTicketInput {
  type: SupportTicketType;
  module: string;
  title: string;
  description: string;
  name: string;
  /** E-mail ou usuário do chat, se a resposta deve ir para outro lugar. */
  contact?: string;
  /** Leva a versão do Hub e a do sistema operacional. */
  includeEnvironment: boolean;
}

export interface SupportEnvironment {
  appVersion: string;
  system: string;
}

/** O que a tela precisa antes de abrir: se há destino e o que iria junto. */
export interface SupportTicketState {
  available: boolean;
  environment: SupportEnvironment;
}

export interface SupportTicketResult {
  protocol: string;
}

const clean = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const cleanLine = (value: unknown, max: number): string => clean(typeof value === 'string' ? value.replace(/\s+/g, ' ') : value, max);

/** Valida o que veio de fora (IPC/REST). Devolve `null` quando falta título, descrição, nome ou tipo. */
export function sanitizeSupportTicketInput(raw: unknown): SupportTicketInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const type = SUPPORT_TICKET_TYPES.find((t) => t.id === r.type)?.id;
  const title = cleanLine(r.title, SUPPORT_MAX_TITLE);
  const description = clean(r.description, SUPPORT_MAX_DESCRIPTION);
  const name = cleanLine(r.name, SUPPORT_MAX_NAME);
  if (!type || !title || !description || !name) return null;
  const contact = cleanLine(r.contact, SUPPORT_MAX_CONTACT);
  const module = (APP_MODULE_IDS as readonly unknown[]).includes(r.module) ? (r.module as string) : SUPPORT_GENERAL_MODULE;
  return { type, module, title, description, name, ...(contact ? { contact } : {}), includeEnvironment: r.includeEnvironment === true };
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
  const lines = [
    `${type.icon} *${type.label}* · ${protocol}`,
    `*${neutralize(ticket.title)}*`,
    '',
    neutralize(ticket.description),
    '',
    `Tela: ${moduleLabel}`,
    `De: ${neutralize(ticket.name)}${ticket.contact ? ` (${neutralize(ticket.contact)})` : ''}`
  ];
  if (ticket.includeEnvironment) lines.push(`Hub ${environment.appVersion} · ${environment.system}`);
  return lines.join('\n');
}
