import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalWtaInstallService, type LocalWtaDeps } from './LocalWtaInstallService';
import { WTA_DEFAULT_ANSWERS, WTA_INSTALLER_EXE, WTA_INSTALLER_JAR, type LocalWtaAnswers } from '../../../shared/localWtaInstall';

const answers: LocalWtaAnswers = { ...WTA_DEFAULT_ANSWERS, tnsnamesPath: 'C:\\ora\\tnsnames.ora', alias: 'WINT', dbUser: 'local', dbPassword: 'segredo9', loja: 'L', empresa: 'E' };

describe('LocalWtaInstallService', () => {
  let stage: string;
  let installedAfterRun: boolean;
  let recordSeen: string;
  let deps: LocalWtaDeps;

  beforeEach(() => {
    stage = fs.mkdtempSync(path.join(os.tmpdir(), 'wta-test-'));
    installedAfterRun = true;
    recordSeen = '';
    let ran = false;
    deps = {
      current: vi.fn(async () => ({ serviceExists: ran && installedAfterRun, tnsnamesPath: 'C:\\ora\\tnsnames.ora' })),
      isAdmin: vi.fn(async () => true),
      savedPassword: vi.fn((id: string) => (id === 'c1' ? 'guardada7' : undefined)),
      portBusy: vi.fn(async () => false),
      download: vi.fn(async (_url, dest) => fs.writeFileSync(dest, 'zip')),
      extractFiles: vi.fn(async (_archive, outDir) => fs.writeFileSync(path.join(outDir, WTA_INSTALLER_EXE), 'exe')),
      extractTree: vi.fn(async (_archive, outDir) => {
        fs.mkdirSync(path.join(outDir, 'winthor-jdk-windows', 'bin'), { recursive: true });
        fs.writeFileSync(path.join(outDir, 'winthor-jdk-windows', 'bin', 'java.exe'), '');
        fs.writeFileSync(path.join(outDir, WTA_INSTALLER_JAR), '');
      }),
      run: vi.fn(async (_file, args) => {
        ran = true;
        recordSeen = fs.readFileSync(args[2], 'utf8');
        return { code: 0, output: '[ Starting automated installation ]\nsenha segredo9\n[ Automated installation done ]\n' };
      }),
      openFile: vi.fn(async () => true)
    };
  });

  afterEach(() => fs.rmSync(stage, { recursive: true, force: true }));

  it('instala: roda o Java do instalador com o arquivo de respostas e apaga o arquivo', async () => {
    const result = await new LocalWtaInstallService(deps, stage).install(answers);
    expect(result.success).toBe(true);
    expect(recordSeen).toContain('key="dbpassword" value="segredo9"');
    const [file, args] = vi.mocked(deps.run).mock.calls[0];
    expect(file.endsWith('java.exe')).toBe(true);
    expect(args.slice(0, 2)).toEqual(['-jar', path.join(stage, 'unpacked', WTA_INSTALLER_JAR)]);
    expect(fs.existsSync(args[2])).toBe(false);
    expect(result.logTail).not.toContain('segredo9');
  });

  it('usa a senha da conexão salva quando nenhuma foi digitada', async () => {
    const service = new LocalWtaInstallService(deps, stage);
    expect((await service.install({ ...answers, dbPassword: '', connectionId: 'c1' })).success).toBe(true);
    expect(recordSeen).toContain('key="dbpassword" value="guardada7"');
    expect((await service.install({ ...answers, dbPassword: '', connectionId: 'outra' })).error).toContain('não tem senha salva');
  });

  it('não roda nada com respostas incompletas, WTA já instalado, sem administrador ou porta ocupada', async () => {
    const service = new LocalWtaInstallService(deps, stage);
    expect((await service.install({ ...answers, dbPassword: '' })).success).toBe(false);
    vi.mocked(deps.portBusy).mockImplementation(async (p) => p === 80);
    expect((await service.install(answers)).error).toContain('80');
    vi.mocked(deps.isAdmin).mockResolvedValue(false);
    expect((await service.install(answers)).error).toContain('administrador');
    vi.mocked(deps.current).mockResolvedValue({ serviceExists: true });
    expect((await service.install(answers)).error).toContain('Já existe');
    expect(deps.run).not.toHaveBeenCalled();
    expect(deps.download).not.toHaveBeenCalled();
  });

  it('avisa quando o instalador não conclui', async () => {
    installedAfterRun = false;
    vi.mocked(deps.run).mockResolvedValue({ code: 1, output: '[ Automated installation FAILED! ]' });
    const result = await new LocalWtaInstallService(deps, stage).install(answers);
    expect(result).toMatchObject({ success: false, exitCode: 1, serviceFound: false });
    expect(result.logTail).toContain('FAILED');
  });

  it('modo guiado: baixa uma vez, abre o instalador e reaproveita o arquivo', async () => {
    const service = new LocalWtaInstallService(deps, stage);
    const first = await service.downloadAndOpen();
    expect(first).toMatchObject({ success: true, opened: true, file: path.join(stage, WTA_INSTALLER_EXE) });
    await service.downloadAndOpen();
    expect(deps.download).toHaveBeenCalledTimes(1);
  });

  it('confere as portas das respostas', async () => {
    vi.mocked(deps.portBusy).mockImplementation(async (p) => p === 8101);
    expect(await new LocalWtaInstallService(deps, stage).checkPorts(answers)).toEqual({ success: true, busy: [8101] });
  });
});
