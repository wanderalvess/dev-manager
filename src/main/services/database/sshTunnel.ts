import { createHash } from 'crypto';
import fs from 'fs';
import net from 'net';
import type { Client } from 'ssh2';
import type { DatabaseConnectionConfig, SshTunnelConfig } from '../../../shared/types';
import { DEFAULT_SSH_PORT, usesSsh } from '../../../shared/sshTunnel';
import { SshTunnelError, explainForwardFailure, explainSshFailure, hostKeyError } from './sshErrors';

const CONNECT_TIMEOUT_MS = 15_000;
const KEEPALIVE_MS = 15_000;
const IDLE_CLOSE_MS = 60_000;
const MAX_KEY_BYTES = 64 * 1024;

interface Tunnel {
  port: number;
  sockets: Set<net.Socket>;
  /** Operações que ainda vão usar o túnel, mesmo sem socket aberto (o pg_dump demora a conectar). */
  holds: number;
  /** Última recusa do servidor em chegar ao banco: o driver só enxerga uma conexão que caiu. */
  forwardError: unknown;
  idle?: ReturnType<typeof setTimeout>;
  close: () => void;
}

const tunnels = new Map<string, Promise<Tunnel>>();

/** Mesmo formato do `ssh-keygen -lf`, para dar para comparar. */
export const hostKeyFingerprint = (key: Buffer): string => `SHA256:${createHash('sha256').update(key).digest('base64').replace(/=+$/, '')}`;

/** Tudo que muda o túnel; os segredos só como hash. */
export function sshKeyOf(config: DatabaseConnectionConfig): string {
  if (!usesSsh(config)) return '';
  const { host, port, user, auth, password, keyPath, passphrase, hostKey } = config.ssh!;
  return createHash('sha256').update(JSON.stringify([host, port, user, auth, password, keyPath, passphrase, hostKey, config.host, config.port])).digest('hex');
}

function readPrivateKey(ssh: SshTunnelConfig): Buffer {
  const file = ssh.keyPath?.trim();
  if (!file) throw new SshTunnelError('Informe o arquivo da chave privada do túnel SSH no cadastro da conexão.');
  try {
    if (fs.statSync(file).size > MAX_KEY_BYTES) throw new SshTunnelError(`O arquivo ${file} é grande demais para ser uma chave privada.`);
    return fs.readFileSync(file);
  } catch (err) {
    if (err instanceof SshTunnelError) throw err;
    throw new SshTunnelError(`Não deu para ler a chave privada em ${file}. Confira o caminho e a permissão do arquivo.`);
  }
}

async function connectSsh(ssh: SshTunnelConfig): Promise<Client> {
  if (!ssh.host?.trim() || !ssh.user?.trim()) throw new SshTunnelError('Informe o servidor e o usuário do túnel SSH no cadastro da conexão.');
  const byKey = ssh.auth === 'key';
  const privateKey = byKey ? readPrivateKey(ssh) : undefined;
  const mod = await import('ssh2');
  const { Client: SshClient } = (mod as unknown as { default?: typeof mod }).default ?? mod;
  const client = new SshClient();
  return new Promise<Client>((resolve, reject) => {
    let refusedKey: SshTunnelError | null = null;
    const fail = (err: unknown) => {
      client.destroy();
      reject(refusedKey ?? explainSshFailure(err, ssh));
    };
    client.once('ready', () => resolve(client));
    // Fica ouvindo depois de conectar: sem ouvinte, uma queda da rede encerraria o Hub
    client.on('error', fail);
    client.once('close', () => fail(new Error('o servidor encerrou a conexão')));
    // Servidores com PAM pedem a senha por perguntas. Só responde quando há uma pergunta e ela não aparece na tela
    client.on('keyboard-interactive', (_name: string, _info: string, _lang: string, prompts: Array<{ echo?: boolean }>, finish: (answers: string[]) => void) =>
      finish(prompts.map((p) => (prompts.length === 1 && !p.echo ? ssh.password ?? '' : '')))
    );
    try {
      client.connect({
        host: ssh.host.trim(),
        port: Number(ssh.port) || DEFAULT_SSH_PORT,
        username: ssh.user.trim(),
        ...(byKey ? { privateKey, passphrase: ssh.passphrase || undefined } : { password: ssh.password ?? '', tryKeyboard: true }),
        readyTimeout: CONNECT_TIMEOUT_MS,
        keepaliveInterval: KEEPALIVE_MS,
        keepaliveCountMax: 3,
        // Vem antes da autenticação: chave desconhecida nunca recebe a senha
        hostVerifier: (key) => {
          const presented = hostKeyFingerprint(key);
          if (presented === ssh.hostKey) return true;
          refusedKey = hostKeyError(ssh, presented);
          return false;
        }
      });
    } catch (err) {
      fail(err);
    }
  });
}

async function openTunnel(config: DatabaseConnectionConfig, forget: () => void): Promise<Tunnel> {
  const client = await connectSsh(config.ssh!);
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    clearTimeout(tunnel.idle);
    socket.on('error', () => socket.destroy());
    socket.once('close', () => {
      sockets.delete(socket);
      armIdle(tunnel);
    });
    client.forwardOut('127.0.0.1', socket.remotePort ?? 0, config.host, Number(config.port), (err, stream) => {
      if (err) {
        tunnel.forwardError = err;
        socket.destroy();
        return;
      }
      stream.on('error', () => socket.destroy());
      stream.once('close', () => socket.destroy());
      socket.once('close', () => stream.destroy());
      socket.pipe(stream).pipe(socket);
    });
  });
  const tunnel: Tunnel = {
    port: 0,
    sockets,
    holds: 0,
    forwardError: null,
    close: () => {
      forget();
      clearTimeout(tunnel.idle);
      sockets.forEach((s) => s.destroy());
      server.close();
      client.end();
    }
  };
  client.once('close', tunnel.close);
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      // Só esta máquina alcança a porta
      server.listen(0, '127.0.0.1', resolve);
    });
  } catch (err) {
    tunnel.close();
    throw explainSshFailure(err, config.ssh!);
  }
  tunnel.port = (server.address() as net.AddressInfo).port;
  return tunnel;
}

function armIdle(tunnel: Tunnel): void {
  clearTimeout(tunnel.idle);
  if (tunnel.sockets.size > 0 || tunnel.holds > 0) return;
  tunnel.idle = setTimeout(tunnel.close, IDLE_CLOSE_MS);
  tunnel.idle.unref?.();
}

function tunnelFor(config: DatabaseConnectionConfig): Promise<Tunnel> {
  const key = sshKeyOf(config);
  const open = tunnels.get(key);
  if (open) return open;
  const opening: Promise<Tunnel> = openTunnel(config, () => {
    if (tunnels.get(key) === opening) tunnels.delete(key);
  });
  tunnels.set(key, opening);
  opening.catch(() => tunnels.delete(key));
  return opening;
}

/**
 * Roda `fn` com o endereço por onde o banco responde. Sem SSH é o próprio; com SSH é uma porta local que sai no servidor.
 * Drivers e ferramentas (pg_dump, expdp) usam o mesmo caminho, porque para eles é só um host e uma porta.
 */
export async function withSshRoute<T>(config: DatabaseConnectionConfig, fn: (routed: DatabaseConnectionConfig) => Promise<T>): Promise<T> {
  if (!usesSsh(config)) return fn(config);
  const tunnel = await tunnelFor(config);
  tunnel.holds++;
  clearTimeout(tunnel.idle);
  tunnel.forwardError = null;
  try {
    return await fn({ ...config, host: '127.0.0.1', port: tunnel.port, ssh: undefined });
  } catch (err) {
    throw tunnel.forwardError ? explainForwardFailure(tunnel.forwardError, config) : err;
  } finally {
    tunnel.holds--;
    armIdle(tunnel);
  }
}

/** Fecha os túneis abertos. Chamado ao encerrar o app, depois das sessões. */
export async function closeSshTunnels(): Promise<void> {
  const open = [...tunnels.values()];
  await Promise.all(open.map((t) => t.then((tunnel) => tunnel.close(), () => undefined)));
}
