import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalExtrasService, type LocalExtrasDeps } from './LocalExtrasService';

describe('LocalExtrasService', () => {
  let tmp: string;
  let root: string;
  let installed: string[];
  let deps: LocalExtrasDeps;
  const file = (name: string) => {
    const p = path.join(tmp, name);
    fs.writeFileSync(p, 'x');
    return p;
  };

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'extras-'));
    root = path.join(tmp, 'PdvSync');
    installed = [];
    deps = {
      services: vi.fn(async (patterns: string[]) => installed.filter((n) => patterns.some((p) => n.toLowerCase().includes(p.replace(/\*/g, '').toLowerCase()))).map((name) => ({ name, state: 'RUNNING' }))),
      isAdmin: vi.fn(async () => true),
      query: vi.fn(async (cmd: string) => (cmd === 'node' ? 'v18.1.0' : 'Microsoft.AspNetCore.App 6.0.1 [x]')),
      envVars: vi.fn(async () => ['DOTNET_ENVIRONMENT']),
      extractFiles: vi.fn(async (_a, out) => fs.writeFileSync(path.join(out, 'SiTef_S.msi'), 'm')),
      extractTree: vi.fn(async (_a, out) => {
        fs.mkdirSync(path.join(out, 'PdvSync', 'PDVSync.Client.Servico.Up'), { recursive: true });
        fs.writeFileSync(path.join(out, 'PdvSync', 'servicos.bat'), 'echo');
      }),
      run: vi.fn(async () => ({ code: 0, output: 'ok' }))
    };
  });

  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('mostra o que está instalado e o que falta para o PDVSync', async () => {
    installed = ['SiTef Demo'];
    const status = await new LocalExtrasService(deps, root).status();
    expect(status.extras?.find((e) => e.id === 'sitef')?.services).toHaveLength(1);
    expect(status.extras?.find((e) => e.id === 'pdvsync')?.prereqs).toMatchObject({ node: 18, dotnet6: true, rootExists: false });
    expect(status.extras?.find((e) => e.id === 'pdvsync')?.prereqs?.missingEnv).toContain('LOGCENTRAL_URL');
  });

  it('SiTef: tira o .msi do zip e roda o msiexec sem telas', async () => {
    const result = await new LocalExtrasService(deps, root).install('sitef', file('SitDemo.zip'));
    expect(result.success).toBe(true);
    const [cmd, args] = vi.mocked(deps.run).mock.calls[0];
    expect(cmd).toBe('msiexec.exe');
    expect(args[1].endsWith('SiTef_S.msi')).toBe(true);
    expect(args).toContain('/qn');
  });

  it('Faturamento: roda o .exe direto, sem telas, e mostra o registro se falhar', async () => {
    vi.mocked(deps.run).mockResolvedValue({ code: 2, output: 'falhou aqui' });
    const exe = file('instaladorservidorfaturamento.exe');
    const result = await new LocalExtrasService(deps, root).install('faturamento', exe);
    expect(vi.mocked(deps.run).mock.calls[0][0]).toBe(exe);
    expect(result).toMatchObject({ success: false, exitCode: 2, logTail: 'falhou aqui' });
  });

  it('PDVSync: copia o pacote para a pasta fixa e roda o servicos.bat de lá', async () => {
    vi.mocked(deps.run).mockImplementation(async () => {
      installed = ['PDVSync.Client.API', 'PDVSync.Client.Up', 'PDVSync.Client.Down'];
      return { code: 0, output: 'ok' };
    });
    const result = await new LocalExtrasService(deps, root).install('pdvsync', file('PdvSync.7z'));
    expect(result.success).toBe(true);
    expect(fs.existsSync(path.join(root, 'servicos.bat'))).toBe(true);
    expect(vi.mocked(deps.run).mock.calls[0]).toEqual(['cmd.exe', ['/d', '/c', 'servicos.bat'], root]);
  });

  it('PDVSync: usa o instala_servicos.bat quando o pacote traz esse nome', async () => {
    vi.mocked(deps.extractTree).mockImplementation(async (_a, out) => fs.writeFileSync(path.join(out, 'instala_servicos.bat'), 'echo'));
    await new LocalExtrasService(deps, root).install('pdvsync', file('PDVSync-Client-3.8.22.90.zip'));
    expect(vi.mocked(deps.run).mock.calls[0][1]).toEqual(['/d', '/c', 'instala_servicos.bat']);
  });

  it('PDVSync: não copia nada sem Node ou com a pasta já existente', async () => {
    vi.mocked(deps.query).mockResolvedValue('');
    const service = new LocalExtrasService(deps, root);
    expect((await service.install('pdvsync', file('PdvSync.7z'))).error).toContain('Node.js');
    expect(fs.existsSync(root)).toBe(false);
    expect(deps.extractTree).not.toHaveBeenCalled();
  });

  it('recusa arquivo errado, falta de administrador e o que já está instalado', async () => {
    const service = new LocalExtrasService(deps, root);
    expect((await service.install('sitef', file('a.exe'))).error).toContain('Arquivo inválido');
    installed = ['SiTef'];
    expect((await service.install('sitef', file('a.msi'))).error).toContain('já está instalado');
    vi.mocked(deps.isAdmin).mockResolvedValue(false);
    expect((await service.install('sitef', file('b.msi'))).error).toContain('administrador');
    expect(deps.run).not.toHaveBeenCalled();
  });
});
