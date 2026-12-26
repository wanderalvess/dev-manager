import fs from 'fs';
import net from 'net';
import os from 'os';
import path from 'path';
import { Server, utils } from 'ssh2';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig, SshTunnelConfig } from '../../../shared/types';
import { BackupService } from '../BackupService';
import { SshTunnelError } from './sshErrors';
import { closeSshTunnels, hostKeyFingerprint, withSshRoute } from './sshTunnel';

const hostKeys = utils.generateKeyPairSync('ed25519');
const userKeys = utils.generateKeyPairSync('ed25519');
const lockedKeys = utils.generateKeyPairSync('rsa', { bits: 2048, passphrase: 'frase', cipher: 'aes256-ctr' });
const trusted = hostKeyFingerprint(utils.parseKey(hostKeys.public).getPublicSSH());

let dir: string;
let database: net.Server;
let ssh: any;
let passwordsSeen: string[] = [];
let logins = 0;
let forward: 'ok' | 'refused' | 'keyboard' = 'ok';
const clients = new Set<any>();

const listen = (server: any): Promise<number> => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));

/** Banco de mentira: devolve o que recebe. */
beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-ssh-'));
  fs.writeFileSync(path.join(dir, 'boa'), userKeys.private);
  fs.writeFileSync(path.join(dir, 'com-frase'), lockedKeys.private);
  fs.writeFileSync(path.join(dir, 'texto'), 'isto não é uma chave');
  database = net.createServer((s) => {
    s.on('error', () => undefined);
    s.on('data', (d) => s.write(`eco:${d}`));
  });
  await listen(database);
  ssh = new Server({ hostKeys: [hostKeys.private] }, (client: any) => {
    clients.add(client);
    client.on('error', () => undefined);
    client.on('authentication', (ctx: any) => {
      if (ctx.method === 'password') {
        passwordsSeen.push(ctx.password);
        if (ctx.password === 'certa' && forward !== 'keyboard') return ctx.accept();
      }
      if (ctx.method === 'keyboard-interactive') return ctx.prompt([{ prompt: 'Password: ', echo: false }], (a: string[]) => (a[0] === 'certa' ? ctx.accept() : ctx.reject()));
      const known = [userKeys.public, lockedKeys.public].map((k) => utils.parseKey(k).getPublicSSH());
      if (ctx.method === 'publickey' && known.some((k) => k.equals(ctx.key.data))) return ctx.accept();
      return ctx.reject(['password', 'publickey', 'keyboard-interactive']);
    });
    client.on('ready', () => logins++);
    client.on('tcpip', (accept: any, reject: any, info: any) => {
      if (forward === 'refused') return reject();
      const out = net.connect(info.destPort, info.destIP);
      const channel = accept();
      out.on('error', () => channel.close());
      channel.on('error', () => undefined);
      return out.pipe(channel).pipe(out);
    });
  });
  await listen(ssh);
});
beforeEach(() => {
  passwordsSeen = [];
  logins = 0;
  forward = 'ok';
});
afterEach(closeSshTunnels);
afterAll(() => {
  database.close();
  ssh.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const conn = (over: Partial<SshTunnelConfig> = {}): DatabaseConnectionConfig => ({
  id: 'c', name: 'C', type: 'postgres', host: '127.0.0.1', port: (database.address() as net.AddressInfo).port, database: 'd', user: 'u',
  ssh: { enabled: true, host: '127.0.0.1', port: ssh.address().port, user: 'tunel', auth: 'password', password: 'certa', hostKey: trusted, ...over }
});

const talk = (config: DatabaseConnectionConfig): Promise<string> =>
  new Promise((resolve, reject) => {
    const s = net.connect(config.port, config.host, () => s.write('oi'));
    s.once('data', (d) => {
      s.destroy();
      resolve(String(d));
    });
    s.once('error', reject);
    s.once('close', () => reject(new Error('Connection terminated unexpectedly')));
  });
const failure = async (config: DatabaseConnectionConfig): Promise<SshTunnelError> => {
  const err = await withSshRoute(config, talk).catch((e) => e);
  expect(err).toBeInstanceOf(SshTunnelError);
  return err;
};

describe('túnel SSH', () => {
  it('sem túnel, a conexão segue como está', async () => {
    const direct = conn({ enabled: false });
    expect(await withSshRoute(direct, async (c) => c)).toBe(direct);
  });

  it('leva ao banco por uma porta desta máquina e reaproveita o login', async () => {
    const seen = await withSshRoute(conn(), async (c) => c);
    expect(seen).toMatchObject({ host: '127.0.0.1', ssh: undefined });
    expect(seen.port).not.toBe(conn().port);
    expect(await Promise.all([withSshRoute(conn(), talk), withSshRoute(conn(), talk)])).toEqual(['eco:oi', 'eco:oi']);
    expect(logins).toBe(1);
  });

  it('chave privada, com e sem frase', async () => {
    expect(await withSshRoute(conn({ auth: 'key', keyPath: path.join(dir, 'boa') }), talk)).toBe('eco:oi');
    expect(await withSshRoute(conn({ auth: 'key', keyPath: path.join(dir, 'com-frase'), passphrase: 'frase' }), talk)).toBe('eco:oi');
  });

  it('servidor que pede a senha por pergunta', async () => {
    forward = 'keyboard';
    expect(await withSshRoute(conn(), talk)).toBe('eco:oi');
  });

  it('servidor não confirmado ou com outra chave não recebe a senha', async () => {
    const first = await failure(conn({ hostKey: undefined }));
    expect(first.hostKey).toBe(trusted);
    expect(first.message).toContain('Primeira conexão');
    const changed = await failure(conn({ hostKey: 'SHA256:outra' }));
    expect(changed.hostKey).toBe(trusted);
    expect(changed.message).toContain('mudou');
    expect(passwordsSeen).toEqual([]);
  });

  it('explica cada falha', async () => {
    expect((await failure(conn({ password: 'errada' }))).message).toContain('recusou o usuário tunel com a senha');
    expect((await failure(conn({ auth: 'key', keyPath: path.join(dir, 'com-frase') }))).message).toContain('frase');
    expect((await failure(conn({ auth: 'key', keyPath: path.join(dir, 'com-frase'), passphrase: 'x' }))).message).toContain('frase');
    const text = (await failure(conn({ auth: 'key', keyPath: path.join(dir, 'texto') }))).message;
    expect(text).toContain('não é uma chave privada');
    expect(text).not.toContain('isto não é');
    expect((await failure(conn({ auth: 'key', keyPath: path.join(dir, 'sumiu') }))).message).toContain('Não deu para ler');
    expect((await failure(conn({ port: 1 }))).message).toContain('não respondeu');
    forward = 'refused';
    expect((await failure(conn())).message).toMatch(/não alcançou o banco|não permite túnel/);
  });

  it('backup usa a mesma porta local e deixa a conexão liberada quando o túnel falha', async () => {
    const script = path.join(dir, 'copia.cjs');
    fs.writeFileSync(script, `const [, , host, port, out] = process.argv; const s = require('net').connect(+port, host, () => s.write('dump')); s.once('data', (d) => { require('fs').writeFileSync(out, d); s.destroy(); });`);
    const backup = new BackupService();
    const options = { useCustomCommand: true, customCommand: `"${process.execPath}" "${script}" {host} {port} {filePath}` };
    const refused = await backup.runBackup(conn({ password: 'errada' }), dir, options);
    expect(refused).toMatchObject({ success: false, message: expect.stringContaining('recusou o usuário tunel') });
    const done = await backup.runBackup(conn(), dir, options);
    expect(done).toMatchObject({ success: true });
    expect(fs.readFileSync(done.filePath!, 'utf8')).toBe('eco:dump');
    expect(logins).toBe(1);
  });

  it('erro do banco passa como veio, e o túnel que caiu é reaberto', async () => {
    await expect(withSshRoute(conn(), async () => Promise.reject(new Error('senha do banco')))).rejects.toThrow('senha do banco');
    clients.forEach((c) => c.end());
    await new Promise((r) => setTimeout(r, 150));
    expect(await withSshRoute(conn(), talk)).toBe('eco:oi');
    expect(logins).toBe(2);
  });
});
