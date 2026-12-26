import type { DatabaseConnectionConfig, SshTunnelConfig } from './types';

export const DEFAULT_SSH_PORT = 22;

export const usesSsh = (config: Pick<DatabaseConnectionConfig, 'ssh'>): boolean => !!config.ssh?.enabled;

/** Por qual servidor SSH a conexão passa; vazio quando vai direto. Faz parte do destino, como host e porta. */
export function sshRoute(config: Pick<DatabaseConnectionConfig, 'ssh'>): string {
  return usesSsh(config) ? `${config.ssh!.host}:${config.ssh!.port || DEFAULT_SSH_PORT}` : '';
}

/** Mesmo servidor e mesmo usuário SSH: só então os segredos salvos do túnel podem ser reaproveitados. */
export const sameSshLogin = (a: SshTunnelConfig | undefined, b: SshTunnelConfig | undefined): boolean =>
  !!a && !!b && a.host === b.host && (a.port || DEFAULT_SSH_PORT) === (b.port || DEFAULT_SSH_PORT) && a.user === b.user;

/** Completa senha e frase da chave em branco com as salvas, desde que o destino seja o mesmo. */
export function withSavedSshSecrets(ssh: SshTunnelConfig | undefined, saved: SshTunnelConfig | undefined): SshTunnelConfig | undefined {
  if (!ssh) return ssh;
  const from = sameSshLogin(ssh, saved) ? saved : undefined;
  // A frase é da chave: apontar para outro arquivo não a leva junto
  const phrase = from && from.keyPath === ssh.keyPath ? from.passphrase : undefined;
  const { hasPassword: _p, hasPassphrase: _f, ...rest } = ssh;
  void _p;
  void _f;
  return { ...rest, password: ssh.password || from?.password || '', passphrase: ssh.passphrase || phrase || '' };
}
