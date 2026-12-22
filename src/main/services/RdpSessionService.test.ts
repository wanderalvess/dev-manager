import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RdpSession } from '../../shared/types';
import { ConfigService } from './ConfigService';
import { RdpSessionService, type RdpHostProcess, type RdpSessionDeps } from './RdpSessionService';

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');

class FakeHost implements RdpHostProcess {
  writes: string[] = [];
  killed = false;
  private data: ((c: Buffer | string) => void)[] = [];
  private exit: (() => void)[] = [];
  write = (d: string) => void this.writes.push(d);
  onData = (cb: (c: Buffer | string) => void) => void this.data.push(cb);
  onExit = (cb: () => void) => void this.exit.push(cb);
  kill = () => {
    this.killed = true;
  };
  say(line: string) {
    this.data.forEach((cb) => cb(`${line}\n`));
  }
  die() {
    this.exit.forEach((cb) => cb());
  }
}

describe('RdpSessionService', () => {
  let tmpDir: string;
  let originalConfigDir: string | undefined;
  let config: ConfigService;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rdp-session-'));
    originalConfigDir = process.env.CONFIG_DIR;
    process.env.CONFIG_DIR = tmpDir;
    config = new ConfigService();
    config.saveSettings({
      terminalServers: [
        { id: 'rdp-1', name: 'QA 38', host: 'qa38.local', username: 'ana', domain: 'EMP', password: 'segredo' },
        { id: 'rdp-2', name: 'Homolog', host: 'hom.local' }
      ]
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (originalConfigDir === undefined) delete process.env.CONFIG_DIR;
    else process.env.CONFIG_DIR = originalConfigDir;
  });

  function make(over: Partial<RdpSessionDeps> = {}) {
    const hosts: FakeHost[] = [];
    const spawned: { exe: string; args: string[] }[] = [];
    const events: RdpSession[] = [];
    const service = new RdpSessionService(config, {
      platform: 'win32',
      ensureBinary: async () => 'C:\\cache\\RdpHost.exe',
      spawnHost: (exe, args) => {
        spawned.push({ exe, args });
        const host = new FakeHost();
        hosts.push(host);
        return host;
      },
      getParentHandle: () => '12345',
      emit: (s) => events.push(s),
      ...over
    });
    return { service, hosts, spawned, events };
  }

  const area = { x: 300, y: 60, width: 1000, height: 700 };

  it('abre a sessão: sobe o auxiliar dono da janela do Hub e manda posição e login pelo stdin, não pelo argumento', async () => {
    const { service, hosts, spawned } = make();
    service.layout('rdp-1', area);
    const res = await service.open('rdp-1', area);
    expect(res.success).toBe(true);
    expect(res.session).toMatchObject({ id: 'rdp-1', name: 'QA 38', status: 'connecting' });
    expect(spawned).toEqual([{ exe: 'C:\\cache\\RdpHost.exe', args: ['--parent', '12345'] }]);
    expect(JSON.stringify(spawned)).not.toContain('segredo');
    expect(hosts[0].writes).toEqual([
      'bounds\t300\t60\t1000\t700\t1\n',
      ['connect', b64('qa38.local'), '3389', b64('ana'), b64('EMP'), b64('segredo'), '1000', '700', '1', '0', '0', '0', '1', '2'].join('\t') + '\n'
    ]);
  });

  it('acompanha o estado enviado pelo auxiliar e avisa a tela a cada mudança', async () => {
    const { service, hosts, events } = make();
    await service.open('rdp-1', area);
    hosts[0].say('state\tconnected');
    expect(service.list()[0].status).toBe('connected');
    hosts[0].say(`disconnected\t516\t0\t${b64('Servidor fora do ar.')}`);
    expect(service.list()[0]).toMatchObject({ status: 'disconnected', reason: 'Servidor fora do ar.', reasonCode: 516, endedNormally: false });
    hosts[0].say(`disconnected\t1\t0\t${b64('')}`);
    expect(service.list()[0]).toMatchObject({ reason: 'Você desconectou a sessão.', endedNormally: true });
    expect(events.map((e) => e.status)).toEqual(['starting', 'connecting', 'connected', 'disconnected', 'disconnected']);
  });

  it('abrir de novo o mesmo servidor volta para a sessão existente; desconectada, pede para reconectar', async () => {
    const { service, hosts, spawned } = make();
    await service.open('rdp-1', area);
    await service.open('rdp-1', area);
    expect(spawned).toHaveLength(1);
    hosts[0].say(`disconnected\t516\t0\t${b64('x')}`);
    hosts[0].writes.length = 0;
    await service.open('rdp-1', area);
    expect(hosts[0].writes).toEqual(['reconnect\n']);
  });

  it('só a sessão ativa fica visível: as outras recebem a posição escondida', async () => {
    const { service, hosts } = make();
    await service.open('rdp-1', area);
    await service.open('rdp-2', area);
    hosts.forEach((h) => (h.writes.length = 0));
    service.layout('rdp-2', area);
    expect(hosts[0].writes).toEqual(['bounds\t300\t60\t1000\t700\t0\n']);
    expect(hosts[1].writes).toEqual(['bounds\t300\t60\t1000\t700\t1\n']);
    service.layout(null, null);
    expect(hosts[1].writes.at(-1)).toBe('bounds\t300\t60\t1000\t700\t0\n');
  });

  it('reconectar com o auxiliar vivo manda o comando; sem ele, sobe outro', async () => {
    const { service, hosts, spawned } = make();
    await service.open('rdp-1', area);
    hosts[0].writes.length = 0;
    await service.reconnect('rdp-1');
    expect(hosts[0].writes).toEqual(['reconnect\n']);
    expect(service.list()[0].status).toBe('connecting');
    hosts[0].die();
    expect(service.list()[0]).toMatchObject({ status: 'disconnected', endedNormally: false });
    const res = await service.reconnect('rdp-1');
    expect(res.success).toBe(true);
    expect(spawned).toHaveLength(2);
  });

  it('fechar a aba pede a saída ao auxiliar e o encerra à força se demorar', async () => {
    vi.useFakeTimers();
    const { service, hosts } = make();
    await service.open('rdp-1', area);
    service.close('rdp-1');
    expect(service.list()).toEqual([]);
    expect(hosts[0].writes.at(-1)).toBe('exit\n');
    expect(hosts[0].killed).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(hosts[0].killed).toBe(true);
    // o fim do processo depois do fechamento não ressuscita a sessão nem avisa erro
    hosts[0].die();
    expect(service.list()).toEqual([]);
  });

  it('recusa fora do Windows, servidor desconhecido e falha ao preparar o auxiliar', async () => {
    expect((await make({ platform: 'linux' }).service.open('rdp-1', area)).error).toMatch(/Windows/);
    expect((await make().service.open('nao-existe', area)).error).toMatch(/não encontrado/);
    const broken = make({ ensureBinary: async () => Promise.reject(new Error('csc.exe não encontrado')) });
    const res = await broken.service.open('rdp-1', area);
    expect(res).toMatchObject({ success: false, error: 'csc.exe não encontrado' });
    expect(broken.service.list()[0]).toMatchObject({ status: 'disconnected', reason: 'csc.exe não encontrado' });
  });

  it('revalida o servidor do disco: um config.json editado à mão não vira argumento', async () => {
    config.saveSettings({ terminalServers: [{ id: 'rdp-9', name: 'Ruim', host: 'a b; calc' }] });
    const { service, spawned } = make();
    const res = await service.open('rdp-9', area);
    expect(res.success).toBe(false);
    expect(spawned).toHaveLength(0);
  });

  it('closeAll encerra todas as sessões', async () => {
    vi.useFakeTimers();
    const { service, hosts } = make();
    await service.open('rdp-1', area);
    await service.open('rdp-2', area);
    service.closeAll();
    expect(service.list()).toEqual([]);
    expect(hosts.every((h) => h.writes.at(-1) === 'exit\n')).toBe(true);
  });

  describe('conexão rápida', () => {
    it('abre sem cadastrar, separando porta e domínio, e não grava nada na config', async () => {
      const { service, hosts } = make();
      const res = await service.openQuick({ host: 'srv-x:3390', username: 'SP01\\ana', password: 'p' }, area);
      expect(res.session).toMatchObject({ name: 'srv-x:3390', quick: true });
      const connect = hosts[0].writes.find((w) => w.startsWith('connect'))!.trimEnd().split('\t');
      expect(connect.slice(1, 6)).toEqual([b64('srv-x'), '3390', b64('ana'), b64('SP01'), b64('p')]);
      expect(config.getSettings().terminalServers).toHaveLength(2);
      expect(JSON.stringify(config.getSettings())).not.toContain('srv-x');
    });

    it('recusa endereço inválido sem abrir processo', async () => {
      const { service, hosts } = make();
      expect((await service.openQuick({ host: 'srv x; calc' }, area)).success).toBe(false);
      expect(hosts).toHaveLength(0);
    });

    it('fechar a aba esquece o servidor e a senha', async () => {
      const { service } = make();
      const id = (await service.openQuick({ host: 'srv-x', password: 'p' }, area)).session!.id;
      expect(service.quickServer(id)?.password).toBe('p');
      service.close(id);
      expect(service.quickServer(id)).toBeUndefined();
      expect((await service.open(id, area)).success).toBe(false);
    });

    it('depois de salva, a aba deixa de ser rápida', async () => {
      const { service, events } = make();
      const id = (await service.openQuick({ host: 'srv-x' }, area)).session!.id;
      service.markQuickSaved(id);
      expect(events[events.length - 1]).toMatchObject({ id, quick: false });
    });
  });

  it('leva as opções do servidor ao auxiliar', async () => {
    config.saveSettings({ terminalServers: [{ id: 'rdp-9', name: 'Opt', host: 'opt.local', options: { drives: true, authentication: 'connect' } }] });
    const { service, hosts } = make();
    await service.open('rdp-9', area);
    expect(hosts[0].writes.find((w) => w.startsWith('connect'))!.trimEnd().split('\t').slice(8)).toEqual(['1', '0', '1', '0', '1', '0']);
  });
});
