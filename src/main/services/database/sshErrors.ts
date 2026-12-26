import type { DatabaseConnectionConfig, SshTunnelConfig } from '../../../shared/types';
import { DEFAULT_SSH_PORT } from '../../../shared/sshTunnel';

/** Falha do túnel já explicada em português: a mensagem vai para a tela como está. */
export class SshTunnelError extends Error {
  /** Impressão digital apresentada pelo servidor, quando falta a pessoa confirmar. */
  readonly hostKey?: string;
  constructor(message: string, hostKey?: string) {
    super(message);
    this.name = 'SshTunnelError';
    this.hostKey = hostKey;
  }
}

const steps = (title: string, ...items: string[]): string => [title, 'Como resolver:', ...items.map((s, i) => `${i + 1}. ${s}`)].join('\n');
const server = (ssh: SshTunnelConfig): string => `${ssh.host}:${ssh.port || DEFAULT_SSH_PORT}`;

export function hostKeyError(ssh: SshTunnelConfig, presented: string): SshTunnelError {
  if (!ssh.hostKey) {
    return new SshTunnelError(
      `Primeira conexão com o servidor SSH ${server(ssh)}. Ele se identificou com a chave ${presented}.\nConfira esse código com quem administra o servidor. Se for o mesmo, confie na chave em Editar conexão, no botão Testar Conexão.`,
      presented
    );
  }
  return new SshTunnelError(
    `A chave do servidor SSH ${server(ssh)} mudou, e o Hub não conectou. Pode ser uma reinstalação do servidor ou alguém se passando por ele.\nAntes: ${ssh.hostKey}\nAgora: ${presented}\nSó aceite a nova depois de confirmar com quem administra o servidor.`,
    presented
  );
}

export function explainSshFailure(err: unknown, ssh: SshTunnelConfig): SshTunnelError {
  if (err instanceof SshTunnelError) return err;
  const e = err as { message?: string; level?: string; code?: string };
  const raw = e?.message || String(err);
  const text = `${raw} ${e?.code ?? ''}`;
  if (/passphrase|integrity check failed|bad decrypt/i.test(raw)) {
    return new SshTunnelError(steps('A chave privada do túnel SSH tem frase secreta, e a do cadastro está em branco ou não é a certa.', 'Digite a frase da chave no cadastro da conexão.'));
  }
  if (/privateKey|Unsupported key format/i.test(raw)) {
    return new SshTunnelError(steps('O arquivo informado não é uma chave privada que o Hub consiga ler.', 'Escolha a chave privada, e não o arquivo .pub.', 'Chave do PuTTY (.ppk): exporte no PuTTYgen em Conversions > Export OpenSSH key.'));
  }
  if (e?.level === 'client-authentication' || /authentication methods failed/i.test(raw)) {
    const how = ssh.auth === 'key' ? 'a chave' : 'a senha';
    return new SshTunnelError(steps(`O servidor SSH ${server(ssh)} recusou o usuário ${ssh.user} com ${how} informada.`, 'Confira o usuário SSH. Ele costuma ser diferente do usuário do banco.', ssh.auth === 'key' ? 'Confirme que a chave pública está em authorized_keys nesse servidor.' : 'Alguns servidores só aceitam chave: nesse caso, troque a autenticação para Chave privada.'));
  }
  if (/ENOTFOUND|EAI_AGAIN/.test(text)) {
    return new SshTunnelError(steps(`O nome do servidor SSH "${ssh.host}" não foi encontrado.`, 'Confira o nome digitado e se a VPN está conectada.', 'Se o nome não resolver, use o IP do servidor.'));
  }
  if (/ECONNREFUSED|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|Timed out/i.test(text)) {
    return new SshTunnelError(steps(`O servidor SSH ${server(ssh)} não respondeu.`, 'Confira o host e a porta do SSH e se a VPN está conectada.', 'Confirme que o serviço SSH está ativo e que o firewall libera a porta.'));
  }
  return new SshTunnelError(`O túnel SSH por ${server(ssh)} falhou: ${raw}`);
}

/** O SSH conectou, mas o servidor não alcançou o banco. */
export function explainForwardFailure(err: unknown, config: DatabaseConnectionConfig): SshTunnelError {
  const raw = (err as Error)?.message || String(err);
  const target = `${config.host}:${config.port}`;
  if (/prohibited/i.test(raw)) {
    return new SshTunnelError(steps(`O servidor SSH ${config.ssh!.host} aceitou o login, mas não permite túnel.`, 'Peça a quem administra o servidor para liberar AllowTcpForwarding para o seu usuário.'));
  }
  return new SshTunnelError(
    steps(`O SSH conectou, mas o servidor ${config.ssh!.host} não alcançou o banco em ${target}.`, 'Host e porta do banco são vistos a partir do servidor SSH: se o banco está nele, use 127.0.0.1.', 'Confirme que o banco está ativo e que a porta está certa.') + `\nResposta do servidor: ${raw}`
  );
}
