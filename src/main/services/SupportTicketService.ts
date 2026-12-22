import os from 'os';
import { randomUUID } from 'crypto';
import {
  SUPPORT_GENERAL_MODULE,
  buildSupportProtocol,
  buildSupportTicketMessage,
  isGoogleChatWebhookUrl,
  sanitizeSupportTicketInput,
  type SupportEnvironment,
  type SupportTicketResult,
  type SupportTicketState
} from '../../shared/supportTicket';
import { httpRequest } from '../utils/httpRequest';
import { isCertificateErrorCode } from '../utils/systemCa';

/** Injetada no build do app (vite.config.ts) a partir do segredo do CI; no servidor web vale a variável de ambiente. */
declare const __SUPPORT_CHAT_WEBHOOK_URL__: string | undefined;

const SEND_TIMEOUT_MS = 20_000;

function defaultWebhookUrl(): string {
  const fromEnv = (process.env.SUPPORT_CHAT_WEBHOOK_URL || '').trim();
  if (fromEnv) return fromEnv;
  return typeof __SUPPORT_CHAT_WEBHOOK_URL__ === 'string' ? __SUPPORT_CHAT_WEBHOOK_URL__.trim() : '';
}

export interface SupportTicketServiceOptions {
  appVersion: string;
  webhookUrl?: string;
  system?: string;
  now?: () => Date;
  request?: typeof httpRequest;
}

/**
 * Envia o chamado ao espaço do Google Chat de quem mantém o Hub. A URL tem a chave do webhook: nunca vai para o
 * renderer, para log nem para mensagem de erro. Nada é guardado na máquina.
 */
export class SupportTicketService {
  private readonly webhookUrl: string;
  private readonly environment: SupportEnvironment;
  private readonly now: () => Date;
  private readonly request: typeof httpRequest;

  constructor(options: SupportTicketServiceOptions) {
    const url = options.webhookUrl ?? defaultWebhookUrl();
    this.webhookUrl = isGoogleChatWebhookUrl(url) ? url : '';
    this.environment = { appVersion: options.appVersion, system: options.system ?? `${os.version()} (${os.release()})` };
    this.now = options.now ?? (() => new Date());
    this.request = options.request ?? httpRequest;
  }

  public getState(): SupportTicketState {
    return { available: !!this.webhookUrl, environment: { ...this.environment } };
  }

  public async submit(raw: unknown, moduleLabel?: unknown): Promise<SupportTicketResult> {
    const ticket = sanitizeSupportTicketInput(raw);
    if (!ticket) throw new Error('Preencha o tipo, o título, a descrição e o seu nome.');
    if (!this.webhookUrl) throw new Error('Esta instalação não tem um canal de chamados configurado.');

    const protocol = buildSupportProtocol(this.now(), randomUUID());
    const label =
      ticket.module === SUPPORT_GENERAL_MODULE
        ? 'O Hub como um todo'
        : typeof moduleLabel === 'string' && /^[^<>\n]{1,80}$/.test(moduleLabel)
          ? moduleLabel
          : ticket.module;
    const body = JSON.stringify({ text: buildSupportTicketMessage(ticket, protocol, label, this.environment) });

    let status: number;
    try {
      const res = await this.request(this.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body,
        timeout: SEND_TIMEOUT_MS,
        verifyTls: true
      });
      if (res.ok) return { protocol };
      status = res.status;
    } catch (err) {
      if (isCertificateErrorCode((err as NodeJS.ErrnoException)?.code)) {
        throw new Error('A conexão com o Google Chat não é confiável nesta rede (certificado não reconhecido). O chamado não foi enviado.');
      }
      throw new Error('Não foi possível falar com o Google Chat. Confira a internet, a VPN ou o proxy e tente de novo.');
    }
    if (status === 429) throw new Error('Muitos chamados ao mesmo tempo. Espere um minuto e tente de novo.');
    if ([400, 401, 403, 404].includes(status)) {
      throw new Error(`O canal de chamados recusou o envio (HTTP ${status}). Atualize o Hub; se continuar, avise quem mantém o app.`);
    }
    throw new Error(`O Google Chat respondeu HTTP ${status}. Tente de novo em instantes.`);
  }
}
