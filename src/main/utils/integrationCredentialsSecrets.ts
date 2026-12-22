import type { IntegrationCredentialKey, IntegrationCredentials } from '../../shared/types';
import { urlOrigin } from '../../shared/zephyrAccess';
import { decryptSecret, encryptSecret } from './secretsCrypto';

const KEYS: IntegrationCredentialKey[] = ['jira', 'confluence', 'zephyr'];

function mapTokens(creds: IntegrationCredentials | undefined, fn: (token: string) => string | undefined): IntegrationCredentials | undefined {
  if (!creds) return creds;
  const out: IntegrationCredentials = {};
  for (const k of KEYS) {
    const c = creds[k];
    if (c) out[k] = { ...c, token: c.token ? fn(c.token) ?? '' : '' };
  }
  return out;
}

/** Cópia com tokens criptografados, pronta para gravar em disco. */
export const encryptIntegrationCredentials = (creds: IntegrationCredentials | undefined, dir: string) =>
  mapTokens(creds, (t) => encryptSecret(t, dir));

export const decryptIntegrationCredentials = (creds: IntegrationCredentials | undefined, dir: string) =>
  mapTokens(creds, (t) => decryptSecret(t, dir));

/** Versão para o renderer/REST/MCP: token vazio e `hasToken` indicando se existe. */
export function sanitizeIntegrationCredentials(creds: IntegrationCredentials | undefined): IntegrationCredentials | undefined {
  if (!creds) return creds;
  const out: IntegrationCredentials = {};
  for (const k of KEYS) {
    const c = creds[k];
    if (c) out[k] = { ...c, token: '', hasToken: Boolean(c.token?.trim()) };
  }
  return out;
}

/** Ao salvar: token em branco mantém o atual, a menos que o servidor tenha mudado (evita enviar o token a outro destino). Corrigir só o caminho mantém. */
export function preserveIntegrationCredentials(incoming: IntegrationCredentials | undefined, current: IntegrationCredentials | undefined): IntegrationCredentials | undefined {
  if (!incoming) return incoming;
  const out: IntegrationCredentials = {};
  for (const k of KEYS) {
    const c = incoming[k];
    if (!c) continue;
    const existing = current?.[k];
    const destinationChanged = !!existing && !!c.baseUrl && c.baseUrl !== existing.baseUrl && (!urlOrigin(c.baseUrl) || urlOrigin(c.baseUrl) !== urlOrigin(existing.baseUrl));
    const { hasToken: _ignored, ...rest } = c;
    out[k] = { ...rest, token: c.token || (destinationChanged ? '' : existing?.token || '') };
  }
  return out;
}
