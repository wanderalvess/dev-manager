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

  describe('espera a API do WTA (deadlock de subida)', () => {
    const wait = { pollMs: 1, timeoutMs: 5, restarts: 2 };

    it('não reinicia quando a API já responde', async () => {
      deps.apiAnswers = vi.fn(async () => true);
      deps.restartService = vi.fn(async () => true);
      const result = await new LocalWtaInstallService(deps, stage, wait).install(answers);
      expect(result).toMatchObject({ success: true, apiReady: true });
      expect(deps.restartService).not.toHaveBeenCalled();
      expect(vi.mocked(deps.apiAnswers).mock.calls[0][0]).toBe(Number(answers.httpPort));
    });

    it('reinicia o serviço e segue quando a API só sobe depois do reinício', async () => {
      let restarted = 0;
      deps.restartService = vi.fn(async () => ++restarted > 0);
      deps.apiAnswers = vi.fn(async () => restarted >= 1);
      const result = await new LocalWtaInstallService(deps, stage, wait).install(answers);
      expect(result).toMatchObject({ success: true, apiReady: true });
      expect(deps.restartService).toHaveBeenCalledTimes(1);
    });

    it('desiste depois do limite de reinícios, sem falhar a instalação', async () => {
      deps.apiAnswers = vi.fn(async () => false);
      deps.restartService = vi.fn(async () => true);
      const result = await new LocalWtaInstallService(deps, stage, wait).install(answers);
      expect(result).toMatchObject({ success: true, apiReady: false });
      expect(deps.restartService).toHaveBeenCalledTimes(2);
    });

    it('não instala com o banco fora do ar', async () => {
      deps.dbReachable = vi.fn(async () => false);
      const direct = { ...answers, useTns: false, dbHost: 'localhost', dbPort: '1538', dbSid: 'FREEPDB1' };
      const result = await new LocalWtaInstallService(deps, stage, wait).install(direct);
      expect(result.success).toBe(false);
      expect(result.error).toContain('localhost:1538');
      expect(deps.dbReachable).toHaveBeenCalledWith('localhost', 1538);
      expect(deps.download).not.toHaveBeenCalled();
    });

    it('não reinicia o WTA quando a API não sobe por falta do banco', async () => {
      let calls = 0;
      deps.dbReachable = vi.fn(async () => ++calls === 1);
      deps.apiAnswers = vi.fn(async () => false);
      deps.restartService = vi.fn(async () => true);
      const direct = { ...answers, useTns: false, dbHost: 'localhost', dbPort: '1538', dbSid: 'FREEPDB1' };
      const result = await new LocalWtaInstallService(deps, stage, wait).install(direct);
      expect(result).toMatchObject({ success: true, apiReady: false, dbDown: true });
      expect(deps.restartService).not.toHaveBeenCalled();
    });

    it('troca o $serverhost que o instalador deixa no banco por localhost, sem derrubar se falhar', async () => {
      const direct = { ...answers, useTns: false, dbHost: 'localhost', dbPort: '1538', dbSid: 'FREEPDB1', dbUser: 'LOCAL' };
      deps.runDbUpdate = vi.fn(async () => 1);
      const ok = await new LocalWtaInstallService(deps, stage, wait).install(direct);
      expect(ok.success).toBe(true);
      expect(deps.runDbUpdate).toHaveBeenCalledTimes(2);
      expect(vi.mocked(deps.runDbUpdate!).mock.calls[0]).toEqual([expect.objectContaining({ host: 'localhost', port: 1538, service: 'FREEPDB1', user: 'LOCAL' }), expect.stringContaining('IPMOBILE'), { host: 'localhost' }]);
    });

    it('reinicia o WTA logo depois de acertar o endereço no banco, sem esperar o fim do tempo da API', async () => {
      const direct = { ...answers, useTns: false, dbHost: 'localhost', dbPort: '1538', dbSid: 'FREEPDB1', dbUser: 'LOCAL' };
      let restarted = 0;
      deps.runDbUpdate = vi.fn(async () => 1);
      deps.restartService = vi.fn(async () => ++restarted > 0);
      deps.apiAnswers = vi.fn(async () => restarted >= 1);
      const result = await new LocalWtaInstallService(deps, stage, wait).install(direct);
      expect(result).toMatchObject({ success: true, apiReady: true });
      expect(deps.restartService).toHaveBeenCalledTimes(1);
      expect(vi.mocked(deps.apiAnswers).mock.calls.length).toBe(1); // já respondeu na primeira conferência
    });

    it('não reinicia por causa do banco quando nenhum parâmetro precisou de ajuste', async () => {
      const direct = { ...answers, useTns: false, dbHost: 'localhost', dbPort: '1538', dbSid: 'FREEPDB1', dbUser: 'LOCAL' };
      deps.runDbUpdate = vi.fn(async () => 0);
      deps.restartService = vi.fn(async () => true);
      deps.apiAnswers = vi.fn(async () => true);
      await new LocalWtaInstallService(deps, stage, wait).install(direct);
      expect(deps.restartService).not.toHaveBeenCalled();
    });

    it('só avisa quando não consegue acertar o endereço no banco', async () => {
      const direct = { ...answers, useTns: false, dbHost: 'localhost', dbPort: '1538', dbSid: 'FREEPDB1', dbUser: 'LOCAL' };
      deps.runDbUpdate = vi.fn(async () => {
        throw new Error('ORA-00942');
      });
      const progress: string[] = [];
      const result = await new LocalWtaInstallService(deps, stage, wait).install(direct, (p) => progress.push(p.message));
      expect(result.success).toBe(true);
      expect(progress.join('\n')).toContain('IPMOBILE');
    });

    it('sem conseguir acertar o endereço, espera uma vez e não reinicia à toa', async () => {
      deps.runDbUpdate = vi.fn(async () => {
        throw new Error('ORA-00942 segredo9');
      });
      deps.apiAnswers = vi.fn(async () => false);
      deps.restartService = vi.fn(async () => true);
      const result = await new LocalWtaInstallService(deps, stage, wait).install({ ...answers, useTns: false, dbHost: 'localhost', dbPort: '1538', dbSid: 'FREEPDB1', dbUser: 'LOCAL' });
      expect(result).toMatchObject({ success: true, apiReady: false, hostFixError: expect.stringContaining('IPMOBILE') });
      expect(result.hostFixError).not.toContain('segredo9');
      expect(deps.restartService).not.toHaveBeenCalled();
    });

    it('com o banco digitado, tenta por SID só quando o listener não conhece o nome do serviço', async () => {
      const modes: string[] = [];
      deps.runDbUpdate = vi.fn(async (db) => {
        modes.push(db.mode);
        if (db.mode === 'serviceName') throw new Error('ORA-12514: não encontrado pelo Listener');
        return 1;
      });
      const ok = await new LocalWtaInstallService(deps, stage, wait).install({ ...answers, useTns: false, dbHost: 'localhost', dbPort: '1538', dbSid: 'FREEPDB1', dbUser: 'LOCAL' });
      expect(ok.hostFixError).toBeUndefined();
      expect(modes).toEqual(['serviceName', 'sid', 'sid']);
    });

    it('senha recusada não é tentada de novo por SID (cada tentativa conta para o bloqueio do usuário)', async () => {
      deps.runDbUpdate = vi.fn(async () => {
        throw new Error('Falha de autenticação');
      });
      const result = await new LocalWtaInstallService(deps, stage, wait).install({ ...answers, useTns: false, dbHost: 'localhost', dbPort: '1538', dbSid: 'FREEPDB1', dbUser: 'LOCAL' });
      expect(result.hostFixError).toContain('Falha de autenticação');
      expect(deps.runDbUpdate).toHaveBeenCalledTimes(1);
    });

    it('não espera nada quando o ambiente não oferece a conferência', async () => {
      const result = await new LocalWtaInstallService(deps, stage, wait).install(answers);
      expect(result).toMatchObject({ success: true, apiReady: true });
    });
  });

  describe('JDK que já existe ao lado', () => {
    const withJdk = (release?: string) => {
      const home = path.join(stage, 'produtos', 'winthor-jdk');
      fs.mkdirSync(path.join(home, 'bin'), { recursive: true });
      fs.writeFileSync(path.join(home, 'bin', 'java.exe'), '');
      if (release) fs.writeFileSync(path.join(home, 'release'), release);
    };
    // A pasta de instalação é validada como caminho do Windows; no CI (Linux) o temporário não serve
    const local = () => ({ ...answers, installPath: path.join(stage, 'produtos', 'winthor') });

    it.skipIf(process.platform !== 'win32')('recusa antes de baixar quando não é o Java 8', async () => {
      withJdk('JAVA_VERSION="11.0.2"\nOS_NAME="Windows"\n');
      const result = await new LocalWtaInstallService(deps, stage).install(local());
      expect(result.error).toContain('Java 11.0.2');
      expect(deps.download).not.toHaveBeenCalled();
    });

    it.skipIf(process.platform !== 'win32')('mantém o Java 8 e, sem conseguir ler a versão, só avisa', async () => {
      for (const release of ['JAVA_VERSION="1.8.0_232"\r\n', undefined]) {
        fs.rmSync(path.join(stage, 'produtos'), { recursive: true, force: true });
        withJdk(release);
        deps.current = vi.fn().mockResolvedValueOnce({ serviceExists: false }).mockResolvedValue({ serviceExists: true });
        const progress: string[] = [];
        const result = await new LocalWtaInstallService(deps, stage).install(local(), (p) => progress.push(p.message));
        expect(result.success).toBe(true);
        expect(progress.join('\n')).toContain(release ? 'Java 1.8.0_232' : 'não consegui ler a versão');
        expect(recordSeen).toContain('key="jdk.install" value="false"');
      }
    });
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
    vi.mocked(deps.portBusy).mockImplementation(async (p) => p === 8889);
    expect((await service.install(answers)).error).toContain('8889');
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
