import type { DatabaseConnectionConfig, SshTunnelConfig } from '../../shared/types';
import { decryptSecret, encryptSecret } from './secretsCrypto';

const mapSecrets = (ssh: SshTunnelConfig, change: (value: string) => string | undefined): SshTunnelConfig => ({
  ...ssh,
  ...(ssh.password ? { password: change(ssh.password) } : {}),
  ...(ssh.passphrase ? { passphrase: change(ssh.passphrase) } : {})
});

const onSsh = (conn: DatabaseConnectionConfig, change: (ssh: SshTunnelConfig) => SshTunnelConfig): DatabaseConnectionConfig =>
  conn.ssh ? { ...conn, ssh: change(conn.ssh) } : conn;

export const encryptSshSecrets = (conn: DatabaseConnectionConfig, dir: string): DatabaseConnectionConfig =>
  onSsh(conn, (ssh) => mapSecrets(ssh, (v) => encryptSecret(v, dir)));

export const decryptSshSecrets = (conn: DatabaseConnectionConfig, dir: string): DatabaseConnectionConfig =>
  onSsh(conn, (ssh) => mapSecrets(ssh, (v) => decryptSecret(v, dir)));

/** Versão para o renderer e a API: sem os segredos, só com o sinal de que existem. */
export const sanitizeSshSecrets = (conn: DatabaseConnectionConfig): DatabaseConnectionConfig =>
  onSsh(conn, (ssh) => ({ ...ssh, password: '', passphrase: '', hasPassword: !!ssh.password, hasPassphrase: !!ssh.passphrase }));
