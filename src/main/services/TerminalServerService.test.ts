import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigService } from './ConfigService';
import { TerminalServerService, type TerminalServerDeps } from './TerminalServerService';

describe('TerminalServerService', () => {
  let tmpDir: string;
  let originalConfigDir: string | undefined;
  let config: ConfigService;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rdp-service-'));
    originalConfigDir = process.env.CONFIG_DIR;
    process.env.CONFIG_DIR = tmpDir;
    config = new ConfigService();
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (originalConfigDir === undefined) delete process.env.CONFIG_DIR;
    else process.env.CONFIG_DIR = originalConfigDir;
  });

  function make(overrides: Partial<TerminalServerDeps> = {}) {
    const run = vi.fn(async () => undefined);
    const launch = vi.fn(async () => undefined);
    const scheduled: (() => void)[] = [];
    const service = new TerminalServerService(config, { platform: 'win32', run, launch, schedule: (fn) => scheduled.push(fn), ...overrides });
    return { service, run, launch, scheduled };
  }

  const base = { name: 'QA 38', host: 'qa38.local', username: 'ana', domain: 'EMP', password: 'segredo123' };

  it('salva o servidor com a senha criptografada em disco e sem ela na resposta', () => {
    const { service } = make();
    const res = service.saveServer(base);
    expect(res.success).toBe(true);
    expect(res.server).toMatchObject({ name: 'QA 38', password: '', hasPassword: true });
    const onDisk = fs.readFileSync(path.join(tmpDir, 'config.json'), 'utf-8');
    expect(onDisk).not.toContain('segredo123');
    expect(config.getSettings().terminalServers?.[0].password).toBe('segredo123');
  });

  it('editar sem digitar a senha mantém a salva; trocar o host descarta; hasPassword false apaga', () => {
    const { service } = make();
    const id = service.saveServer(base).server!.id;
    service.saveServer({ id, ...base, password: '', name: 'Renomeado' });
    expect(config.getSettings().terminalServers?.[0]).toMatchObject({ name: 'Renomeado', password: 'segredo123' });
    service.saveServer({ id, ...base, password: '', host: 'outro.local' });
    expect(config.getSettings().terminalServers?.[0].password ?? '').toBe('');
    service.saveServer({ id, ...base, password: 'nova' });
    expect(config.getSettings().terminalServers?.[0].password).toBe('nova');
    service.saveServer({ id, ...base, password: '', hasPassword: false });
    expect(config.getSettings().terminalServers?.[0].password ?? '').toBe('');
  });

  it('recusa servidor inválido e id desconhecido', () => {
    const { service } = make();
    expect(service.saveServer({ name: 'x', host: 'a b' })).toMatchObject({ success: false });
    expect(service.saveServer({ id: 'nao-existe', ...base })).toMatchObject({ success: false, error: 'Servidor não encontrado.' });
  });

  it('grupos: cria, recusa nome repetido e, ao apagar, os servidores ficam sem grupo', () => {
    const { service } = make();
    const group = service.saveGroup({ name: 'Homologação' }).state!.groups[0];
    expect(service.saveGroup({ name: 'homologação' })).toMatchObject({ success: false });
    const serverId = service.saveServer({ ...base, groupId: group.id }).server!.id;
    expect(service.getState().servers[0].groupId).toBe(group.id);
    service.deleteGroup(group.id);
    const state = service.getState();
    expect(state.groups).toEqual([]);
    expect(state.servers.find((s) => s.id === serverId)?.groupId).toBeUndefined();
  });

  it('grupo inexistente no servidor é ignorado', () => {
    const { service } = make();
    expect(service.saveServer({ ...base, groupId: 'fantasma' }).server?.groupId).toBeUndefined();
  });

  it('conectar grava o .rdp sem a senha, põe a credencial no cofre, abre o mstsc e a remove depois', async () => {
    const { service, run, launch, scheduled } = make();
    const id = service.saveServer(base).server!.id;
    const res = await service.connect(id);
    expect(res).toMatchObject({ success: true });
    const rdp = fs.readFileSync(path.join(tmpDir, 'rdp', `${id}.rdp`), 'utf-8');
    expect(rdp).toContain('full address:s:qa38.local');
    expect(rdp).toContain('autoreconnection enabled:i:1');
    expect(rdp).not.toContain('segredo123');
    expect(run).toHaveBeenCalledWith('cmdkey', ['/generic:TERMSRV/qa38.local', '/user:EMP\\ana', '/pass:segredo123']);
    expect(launch).toHaveBeenCalledWith('mstsc.exe', [path.join(tmpDir, 'rdp', `${id}.rdp`)]);
    expect(run).toHaveBeenCalledTimes(1);
    scheduled[0]();
    expect(run).toHaveBeenLastCalledWith('cmdkey', ['/delete:TERMSRV/qa38.local']);
  });

  it('sem senha salva abre o mstsc sem mexer no cofre do Windows', async () => {
    const { service, run, launch } = make();
    const id = service.saveServer({ name: 'Sem senha', host: 'x.local' }).server!.id;
    expect((await service.connect(id)).message).toContain('vai pedir o login');
    expect(run).not.toHaveBeenCalled();
    expect(launch).toHaveBeenCalled();
  });

  it('se o mstsc não abrir, a credencial é removida e o erro volta', async () => {
    const { service, run } = make({ launch: vi.fn(async () => { throw new Error('ENOENT'); }) });
    const id = service.saveServer(base).server!.id;
    const res = await service.connect(id);
    expect(res).toMatchObject({ success: false });
    expect(res.error).toContain('ENOENT');
    expect(run).toHaveBeenLastCalledWith('cmdkey', ['/delete:TERMSRV/qa38.local']);
  });

  it('fora do Windows não tenta abrir nada', async () => {
    const { service, run, launch } = make({ platform: 'linux' });
    const id = service.saveServer(base).server!.id;
    expect(await service.connect(id)).toMatchObject({ success: false });
    expect(run).not.toHaveBeenCalled();
    expect(launch).not.toHaveBeenCalled();
  });

  it('config.json editado à mão com host malicioso não vira comando', async () => {
    const { service, run, launch } = make();
    const id = service.saveServer(base).server!.id;
    const settings = config.getSettings();
    config.saveSettings({ terminalServers: settings.terminalServers!.map((s) => ({ ...s, host: 'a.local /admin' })) });
    expect(await service.connect(id)).toMatchObject({ success: false });
    expect(run).not.toHaveBeenCalled();
    expect(launch).not.toHaveBeenCalled();
  });

  describe('arquivo .rdp', () => {
    it('importa um .rdp em UTF-16 (como o mstsc grava) sem gravar nada', () => {
      const { service } = make();
      const file = path.join(tmpDir, 'Homologação.rdp');
      fs.writeFileSync(file, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('full address:s:srv-h:3390\r\nusername:s:SP01\\ana\r\n', 'utf16le')]));
      expect(service.importRdpFile(file)).toEqual({ success: true, server: { name: 'Homologação', host: 'srv-h', port: 3390, username: 'ana', domain: 'SP01', options: undefined } });
      expect(service.getState().servers).toHaveLength(0);
    });

    it('recusa arquivo sem endereço, grande demais ou inexistente', () => {
      const { service } = make();
      const empty = path.join(tmpDir, 'vazio.rdp');
      fs.writeFileSync(empty, 'screen mode id:i:2');
      expect(service.importRdpFile(empty).error).toContain('full address');
      const big = path.join(tmpDir, 'grande.rdp');
      fs.writeFileSync(big, Buffer.alloc(300 * 1024, 0x61));
      expect(service.importRdpFile(big).success).toBe(false);
      expect(service.importRdpFile(path.join(tmpDir, 'nao-existe.rdp')).success).toBe(false);
    });

    it('exporta sem a senha e sugere um nome de arquivo válido', () => {
      const { service } = make();
      const saved = service.saveServer({ name: 'QA: 38/app', host: 'qa38.local', username: 'ana', password: 'segredo', options: { printers: true } }).server!;
      expect(service.rdpFileName(saved.id)).toBe('QA 38 app.rdp');
      const out = path.join(tmpDir, 'saida.rdp');
      expect(service.exportRdpFile(saved.id, out).success).toBe(true);
      const text = fs.readFileSync(out, 'utf-8');
      expect(text).toContain('full address:s:qa38.local');
      expect(text).toContain('redirectprinters:i:1');
      expect(text).not.toContain('segredo');
      expect(service.exportRdpFile('nao-existe', out).success).toBe(false);
    });
  });
});
