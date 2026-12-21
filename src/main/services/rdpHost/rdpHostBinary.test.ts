import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import { cscPath, ensureRdpHostBinary, type RdpHostBinaryDeps } from './rdpHostBinary';

const SRC = 'C:\\app\\resources\\rdp-host\\RdpHost.cs';
const CACHE = 'C:\\dados\\rdp-host';

/** Sistema de arquivos falso: `files` guarda o que "existe". */
function fakeDeps(files: Set<string>, over: Partial<RdpHostBinaryDeps> = {}): RdpHostBinaryDeps {
  return {
    env: { WINDIR: 'C:\\Windows' },
    exists: (f) => files.has(f),
    readFile: () => Buffer.from('codigo-fonte'),
    mkdir: () => undefined,
    rename: (from, to) => {
      files.delete(from);
      files.add(to);
    },
    remove: (f) => void files.delete(f),
    list: () => [...files].filter((f) => f.startsWith(CACHE)).map((f) => path.basename(f)),
    compile: vi.fn(async (_csc: string, args: string[]) => {
      const out = args.find((a) => a.startsWith('/out:'))!.slice(5);
      files.add(out);
      return { ok: true, output: '' };
    }),
    ...over
  };
}

describe('ensureRdpHostBinary', () => {
  it('compila na primeira vez, com UTF-8 e x64, e guarda o exe com o hash do código', async () => {
    const files = new Set([SRC, cscPath({ WINDIR: 'C:\\Windows' })]);
    const deps = fakeDeps(files);
    const exe = await ensureRdpHostBinary({ sourceCandidates: ['C:\\nao\\existe.cs', SRC], cacheDir: CACHE }, deps);
    expect(exe).toMatch(/RdpHost-[0-9a-f]{12}\.exe$/);
    expect(files.has(exe)).toBe(true);
    const [csc, args] = (deps.compile as ReturnType<typeof vi.fn>).mock.calls[0] as [string, string[]];
    expect(csc.toLowerCase()).toContain('framework64');
    expect(args).toEqual(expect.arrayContaining(['/codepage:65001', '/target:winexe', '/platform:x64', SRC]));
  });

  it('reaproveita o exe já compilado para o mesmo código', async () => {
    const files = new Set([SRC, cscPath({ WINDIR: 'C:\\Windows' })]);
    const first = fakeDeps(files);
    const exe = await ensureRdpHostBinary({ sourceCandidates: [SRC], cacheDir: CACHE }, first);
    const second = fakeDeps(files);
    expect(await ensureRdpHostBinary({ sourceCandidates: [SRC], cacheDir: CACHE }, second)).toBe(exe);
    expect(second.compile).not.toHaveBeenCalled();
  });

  it('apaga as versões antigas do auxiliar', async () => {
    const old = path.join(CACHE, 'RdpHost-aaaaaaaaaaaa.exe');
    const files = new Set([SRC, cscPath({ WINDIR: 'C:\\Windows' }), old]);
    await ensureRdpHostBinary({ sourceCandidates: [SRC], cacheDir: CACHE }, fakeDeps(files));
    expect(files.has(old)).toBe(false);
  });

  it('sem o código-fonte ou sem o csc, explica o que falta', async () => {
    await expect(ensureRdpHostBinary({ sourceCandidates: [SRC], cacheDir: CACHE }, fakeDeps(new Set()))).rejects.toThrow(/RdpHost\.cs/);
    await expect(ensureRdpHostBinary({ sourceCandidates: [SRC], cacheDir: CACHE }, fakeDeps(new Set([SRC])))).rejects.toThrow(/\.NET Framework/);
  });

  it('erro de compilação vira mensagem com o começo da saída do csc e não deixa lixo', async () => {
    const files = new Set([SRC, cscPath({ WINDIR: 'C:\\Windows' })]);
    const deps = fakeDeps(files, { compile: async () => ({ ok: false, output: 'RdpHost.cs(10,5): error CS1002\nsegunda\nterceira\nquarta' }) });
    await expect(ensureRdpHostBinary({ sourceCandidates: [SRC], cacheDir: CACHE }, deps)).rejects.toThrow(/CS1002 segunda terceira$/);
    expect([...files].some((f) => f.includes('building'))).toBe(false);
  });
});
