import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';

export interface RdpHostBinaryDeps {
  env: NodeJS.ProcessEnv;
  exists: (file: string) => boolean;
  readFile: (file: string) => Buffer;
  mkdir: (dir: string) => void;
  rename: (from: string, to: string) => void;
  remove: (file: string) => void;
  list: (dir: string) => string[];
  /** Roda o compilador; devolve o texto que ele imprimiu (erros vão no stdout do csc). */
  compile: (csc: string, args: string[]) => Promise<{ ok: boolean; output: string }>;
}

const defaultDeps: RdpHostBinaryDeps = {
  env: process.env,
  exists: (f) => fs.existsSync(f),
  readFile: (f) => fs.readFileSync(f),
  mkdir: (d) => void fs.mkdirSync(d, { recursive: true }),
  rename: (a, b) => fs.renameSync(a, b),
  remove: (f) => fs.rmSync(f, { force: true }),
  list: (d) => fs.readdirSync(d),
  compile: (csc, args) =>
    new Promise((resolve) => {
      execFile(csc, args, { windowsHide: true, timeout: 60_000, encoding: 'utf8' }, (err, stdout, stderr) =>
        resolve({ ok: !err, output: `${stdout ?? ''}${stderr ?? ''}`.trim() })
      );
    })
};

/** Compilador do .NET Framework 4 (C# 5), que acompanha todo Windows 10/11 de 64 bits. */
export const cscPath = (env: NodeJS.ProcessEnv): string =>
  path.join(env.WINDIR || env.SystemRoot || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');

/**
 * Devolve o `RdpHost.exe` pronto para uso. O auxiliar é compilado aqui, uma vez por versão do código-fonte, com o csc
 * que já vem no Windows: nada de binário no repositório nem de SDK para instalar. O nome leva o hash do .cs, então
 * trocar o código gera um exe novo sem mexer no anterior (que pode estar em uso por uma sessão aberta).
 */
export async function ensureRdpHostBinary(
  options: { sourceCandidates: string[]; cacheDir: string },
  overrides: Partial<RdpHostBinaryDeps> = {}
): Promise<string> {
  const deps = { ...defaultDeps, ...overrides };
  const source = options.sourceCandidates.find((f) => deps.exists(f));
  if (!source) throw new Error('Não encontrei o código do auxiliar RDP (RdpHost.cs) na instalação do Hub.');

  const hash = crypto.createHash('sha256').update(deps.readFile(source)).digest('hex').slice(0, 12);
  const out = path.join(options.cacheDir, `RdpHost-${hash}.exe`);
  if (deps.exists(out)) return out;

  const csc = cscPath(deps.env);
  if (!deps.exists(csc)) throw new Error('O .NET Framework 4 (csc.exe) não foi encontrado neste Windows; não dá para preparar a sessão embutida.');

  deps.mkdir(options.cacheDir);
  const temp = path.join(options.cacheDir, `RdpHost-${hash}.building.exe`);
  const result = await deps.compile(csc, [
    '/nologo',
    '/codepage:65001',
    '/target:winexe',
    '/platform:x64',
    `/out:${temp}`,
    '/r:System.Windows.Forms.dll',
    '/r:System.Drawing.dll',
    '/r:Microsoft.CSharp.dll',
    '/r:System.Core.dll',
    source
  ]);
  if (!result.ok || !deps.exists(temp)) {
    deps.remove(temp);
    throw new Error(`Não consegui preparar o auxiliar RDP: ${result.output.split('\n').slice(0, 3).join(' ') || 'erro do compilador'}`);
  }
  deps.rename(temp, out);

  // Versões antigas do auxiliar saem do caminho (as que estiverem em uso não apagam e ficam para a próxima vez)
  try {
    for (const name of deps.list(options.cacheDir)) {
      if (/^RdpHost-[0-9a-f]+\.exe$/.test(name) && name !== path.basename(out)) deps.remove(path.join(options.cacheDir, name));
    }
  } catch {
    // limpeza é só higiene
  }
  return out;
}
