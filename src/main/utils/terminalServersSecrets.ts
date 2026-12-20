import type { TerminalServer } from '../../shared/types';
import { decryptSecret, encryptSecret } from './secretsCrypto';

/** Cópia com as senhas dos servidores RDP criptografadas, pronta para gravar em disco. */
export const encryptTerminalServers = (servers: TerminalServer[] | undefined, dir: string): TerminalServer[] | undefined =>
  servers?.map((s) => (s.password ? { ...s, password: encryptSecret(s.password, dir) } : s));

export const decryptTerminalServers = (servers: TerminalServer[] | undefined, dir: string): TerminalServer[] | undefined =>
  servers?.map((s) => (s.password ? { ...s, password: decryptSecret(s.password, dir) } : s));

/** Versão para o renderer/REST: senha vazia e `hasPassword` indicando se existe. */
export const sanitizeTerminalServers = (servers: TerminalServer[] | undefined): TerminalServer[] | undefined =>
  servers?.map((s) => ({ ...s, password: '', hasPassword: Boolean(s.password?.trim()) }));

/**
 * Um save que ecoa a lista sanitizada (senha vazia) não apaga a senha salva. Se o servidor de destino mudou, a senha
 * salva NÃO é reaproveitada: sem isso, um payload adulterado que só trocasse o host redirecionaria a credencial real.
 * `hasPassword: false` explícito (sem senha nova) apaga a senha salva.
 */
export function preserveTerminalServerPasswords(candidate: TerminalServer[], current: TerminalServer[] | undefined): TerminalServer[] {
  return candidate.map((s) => {
    const existing = current?.find((e) => e.id === s.id);
    const destinationChanged = !!existing && (existing.host !== s.host || (existing.port ?? 3389) !== (s.port ?? 3389));
    // `hasPassword: false` explícito, sem senha nova, é o pedido de apagar a senha salva
    const clearRequested = s.hasPassword === false && !s.password;
    const rest = { ...s };
    delete rest.hasPassword;
    return { ...rest, password: s.password || (destinationChanged || clearRequested ? '' : existing?.password || '') };
  });
}
