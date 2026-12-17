import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ConfigService } from './ConfigService';
import { RoutinesService } from './RoutinesService';
import { makeZip } from '../utils/zipTestHelper';

// A CCW entrega a rotina num zip com o pacote PCSIS<código>.PC dentro
const ccwZip = makeZip([{ name: 'PCSIS132.PC', data: 'pacote-da-rotina' }]);

function response(status: number, body: Buffer | string = ''): Response {
  return new Response(typeof body === 'string' ? body : new Uint8Array(body), { status });
}

describe('RoutinesService: download pela CCW', () => {
  let configDir: string;
  let appDir: string;
  let service: RoutinesService;
  let configService: ConfigService;
  let originalConfigDir: string | undefined;
  const fetchMock = vi.fn();

  beforeEach(() => {
    configDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-manager-config-'));
    appDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-manager-app-'));
    fs.mkdirSync(path.join(appDir, 'Prod', 'MOD-001'), { recursive: true });
    originalConfigDir = process.env.CONFIG_DIR;
    process.env.CONFIG_DIR = configDir;
    configService = new ConfigService();
    configService.saveSettings({ appPath: appDir });
    service = new RoutinesService(configService);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fs.rmSync(configDir, { recursive: true, force: true });
    fs.rmSync(appDir, { recursive: true, force: true });
    if (originalConfigDir === undefined) delete process.env.CONFIG_DIR;
    else process.env.CONFIG_DIR = originalConfigDir;
  });

  it('sem cookie, a rota com dependências nega (403) e a rota antiga entrega a rotina, com aviso', async () => {
    fetchMock.mockResolvedValueOnce(response(403, '{"mensagem":"Usuário não Autorizado"}')).mockResolvedValueOnce(response(200, ccwZip));

    const res = await service.downloadAndInstallRoutine({ routineCodeOrName: '132', winthorVersion: '37.00' });

    expect(res.success).toBe(true);
    expect(res.withoutDependencies).toBe(true);
    expect(res.message).toContain('sem as dependências');
    expect(fetchMock.mock.calls[0][0]).toContain('/rotinaVersaoComDependencia/PCSIS132/37.00/0/P');
    expect(fetchMock.mock.calls[1][0]).toContain('/downloadRotina/PCSIS132/37/');
    expect(fs.readFileSync(path.join(appDir, 'Prod', 'MOD-001', 'PCSIS132.PC'), 'utf8')).toBe('pacote-da-rotina');
  });

  it('com a rota nova funcionando, não usa a antiga nem avisa', async () => {
    fetchMock.mockResolvedValueOnce(response(200, ccwZip));
    const res = await service.downloadAndInstallRoutine({ routineCodeOrName: '132', winthorVersion: '37.00' });
    expect(res.success).toBe(true);
    expect(res.withoutDependencies).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('se as duas negam, explica que falta o cookie da CCW', async () => {
    fetchMock.mockResolvedValueOnce(response(403)).mockResolvedValueOnce(response(403));
    const res = await service.downloadAndInstallRoutine({ routineCodeOrName: '132', winthorVersion: '37.00' });
    expect(res).toMatchObject({ success: false, error: 'CCW_AUTH_REQUIRED' });
    expect(res.message).toContain('cookie da CCW');
  });

  it('404 na rota nova continua caindo na antiga, sem o aviso de falta de login', async () => {
    fetchMock.mockResolvedValueOnce(response(404)).mockResolvedValueOnce(response(200, ccwZip));
    const res = await service.downloadAndInstallRoutine({ routineCodeOrName: '132', winthorVersion: '37.00' });
    expect(res.success).toBe(true);
    expect(res.withoutDependencies).toBeUndefined();
  });

  it('URL customizada não cai em outra rota', async () => {
    fetchMock.mockResolvedValueOnce(response(403));
    const res = await service.downloadAndInstallRoutine({
      routineCodeOrName: '132',
      winthorVersion: '37.00',
      customDownloadUrl: 'https://centraldecontrole.pcinformatica.com.br/api/rotinas/outra'
    });
    expect(res.success).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
