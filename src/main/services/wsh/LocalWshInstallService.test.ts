import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalWshInstallService, wshInstallerPasswordValue, type LocalWshInstallDeps } from './LocalWshInstallService';
import { WSH_DEFAULT_ANSWERS, type LocalWshAnswers } from '../../../shared/localWshInstall';

const answers: LocalWshAnswers = { ...WSH_DEFAULT_ANSWERS, version: '1.39.22.31', dbSid: 'WINT', dbUser: 'local', dbPassword: 'segredo9' };

describe('LocalWshInstallService', () => {
  let stage: string;
  let seen: { record: string; defaults: string };
  let deps: LocalWshInstallDeps;

  beforeEach(() => {
    stage = fs.mkdtempSync(path.join(os.tmpdir(), 'wsh-inst-'));
    seen = { record: '', defaults: '' };
    let ran = false;
    deps = {
      current: vi.fn(async () => ({ serviceExists: ran })),
      isAdmin: vi.fn(async () => true),
      savedPassword: vi.fn((id: string) => (id === 'c1' ? 'guardada7' : undefined)),
      portBusy: vi.fn(async () => false),
      download: vi.fn(async (_v, dest) => fs.writeFileSync(dest, 'exe')),
      extractTree: vi.fn(async (_a, outDir) => {
        fs.mkdirSync(path.join(outDir, 'winthor-jdk-windows', 'bin'), { recursive: true });
        fs.writeFileSync(path.join(outDir, 'winthor-jdk-windows', 'bin', 'java.exe'), '');
        fs.writeFileSync(path.join(outDir, 'WSH-setup-1.39.22.31-full.jar'), '');
      }),
      readSpec: vi.fn(async () => ['hostname', 'port', 'sid', 'dbusername', 'dbpassword', 'wshport'].map((v) => `<field variable="${v}"/>`).join('')),
      run: vi.fn(async (_file, args) => {
        ran = true;
        seen = { defaults: fs.readFileSync(args[3], 'utf8'), record: fs.readFileSync(args[4], 'utf8') };
        return { code: 0, output: `x ${wshInstallerPasswordValue('segredo9')}\n[ Automated installation done ]\n` };
      })
    };
  });

  afterEach(() => fs.rmSync(stage, { recursive: true, force: true }));

  it('a senha vai como o instalador a guardaria', () => {
    // MD5 de "ABC" em maiúsculas
    expect(wshInstallerPasswordValue('abc')).toBe('902FBDD2B1DF0C4F70B4A5D23525E932');
  });

  it('instala com o arquivo de respostas e o de valores iniciais, e apaga os dois', async () => {
    const result = await new LocalWshInstallService(deps, stage).install(answers);
    expect(result.success).toBe(true);
    const [file, args] = vi.mocked(deps.run).mock.calls[0];
    expect(file.endsWith('java.exe')).toBe(true);
    expect(args.slice(0, 3)).toEqual(['-jar', path.join(stage, '1.39.22.31', 'unpacked', 'WSH-setup-1.39.22.31-full.jar'), '-defaults-file']);
    expect(seen.defaults).toBe('INSTALL_GROUP=1completa\n');
    expect(seen.record).toContain(`key="dbpassword" value="${wshInstallerPasswordValue('segredo9')}"`);
    expect(seen.record).not.toContain('segredo9');
    expect(fs.existsSync(args[4])).toBe(false);
    expect(result.logTail).not.toContain(wshInstallerPasswordValue('segredo9'));
  });

  it('usa a senha da conexão salva', async () => {
    await new LocalWshInstallService(deps, stage).install({ ...answers, dbPassword: '', connectionId: 'c1' });
    expect(seen.record).toContain(wshInstallerPasswordValue('guardada7'));
  });

  it('não roda nada com versão inválida, WSH já instalado, sem administrador ou porta ocupada', async () => {
    const service = new LocalWshInstallService(deps, stage);
    expect((await service.install({ ...answers, version: 'x' })).error).toContain('Versão');
    vi.mocked(deps.portBusy).mockResolvedValue(true);
    expect((await service.install(answers)).error).toContain('8090');
    vi.mocked(deps.isAdmin).mockResolvedValue(false);
    expect((await service.install(answers)).error).toContain('administrador');
    vi.mocked(deps.current).mockResolvedValue({ serviceExists: true });
    expect((await service.install(answers)).error).toContain('Já existe');
    expect(deps.run).not.toHaveBeenCalled();
    expect(deps.download).not.toHaveBeenCalled();
  });

  it('o check devolve o banco do WTA instalado quando o Hub o acha', async () => {
    deps.wtaDb = vi.fn(() => ({ host: 'h', port: 1538, service: 'S', user: 'U' }));
    expect(await new LocalWshInstallService(deps, stage).check()).toEqual({ success: true, isAdmin: true, wtaDb: { host: 'h', port: 1538, service: 'S', user: 'U' } });
  });

  it('recusa instalar quando o banco informado não responde, antes de baixar', async () => {
    deps.dbReachable = vi.fn(async () => false);
    const result = await new LocalWshInstallService(deps, stage).install(answers);
    expect(result.success).toBe(false);
    expect(result.error).toContain(`${answers.dbHost}:${answers.dbPort}`);
    expect(deps.dbReachable).toHaveBeenCalledWith(answers.dbHost, Number(answers.dbPort));
    expect(deps.download).not.toHaveBeenCalled();
    expect(deps.run).not.toHaveBeenCalled();
  });

  it('não roda instalador que pede outros dados (versão antiga)', async () => {
    vi.mocked(deps.readSpec).mockResolvedValue('<field variable="wtaurl"/>');
    expect((await new LocalWshInstallService(deps, stage).install(answers)).error).toContain('dados diferentes');
    expect(deps.run).not.toHaveBeenCalled();
  });

  it('avisa quando o instalador não conclui', async () => {
    vi.mocked(deps.run).mockResolvedValue({ code: 1, output: '[ Automated installation FAILED! ]' });
    vi.mocked(deps.current).mockResolvedValue({ serviceExists: false });
    expect(await new LocalWshInstallService(deps, stage).install(answers)).toMatchObject({ success: false, exitCode: 1, serviceFound: false });
  });
});
