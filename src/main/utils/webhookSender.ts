import type { BackupWebhookConfig } from '../../shared/types';
import { httpRequest } from './httpRequest';

/**
 * Envia um corpo já montado a um webhook configurado (os mesmos de Configurações → Banco & Backup).
 * Lança se a rede falhar ou se o destino responder erro: URL revogada responde 404/403 e isso é falha,
 * não "notificado com sucesso".
 */
export async function postWebhook(target: BackupWebhookConfig, payload: string): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (target.authHeader && target.authValue) {
    headers[target.authHeader.trim()] = target.authValue.trim();
  }
  const res = await httpRequest(target.endpointUrl, { method: target.method || 'POST', headers, body: payload });
  if (!res.ok) throw new Error(`O webhook respondeu HTTP ${res.status} ${res.statusText}`.trim());
}
