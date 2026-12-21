import fs from 'fs';
import path from 'path';
import type { OracleClientDetection, OracleClientFound } from '../../shared/types';

/** Só o que a detecção precisa do disco; nos testes entra um falso. */
export interface OracleClientFs {
  isFile(file: string): boolean;
  listDirs(dir: string): string[];
}

const realFs: OracleClientFs = {
  isFile: (file) => {
    try {
      return fs.statSync(file).isFile();
    } catch {
      return false;
    }
  },
  listDirs: (dir) => {
    try {
      return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    } catch {
      return [];
    }
  }
};

const win = path.win32;

/** A pasta do Instant Client é a que tem o oci.dll; é ela que vai no campo da conexão. */
function hasOci(dir: string, io: OracleClientFs): boolean {
  return io.isFile(win.join(dir, 'oci.dll'));
}

/**
 * Procura o Oracle Instant Client no PC: pastas do PATH e do ORACLE_HOME com `oci.dll` e pastas `instantclient*` nos
 * lugares onde o time costuma descompactar (C:\, C:\oracle, Program Files\Oracle, e o mesmo em D:).
 */
export function findOracleClients(env: NodeJS.ProcessEnv = process.env, io: OracleClientFs = realFs): OracleClientFound[] {
  const found = new Map<string, OracleClientFound>();
  const add = (dir: string, source: OracleClientFound['source']) => {
    const key = win.normalize(dir).replace(/[\\/]+$/, '').toLowerCase();
    if (!found.has(key) && hasOci(dir, io)) found.set(key, { dir: win.normalize(dir).replace(/[\\/]+$/, ''), source });
  };

  const pathVar = env.PATH ?? env.Path ?? '';
  for (const dir of pathVar.split(';').filter(Boolean)) add(dir, 'path');
  for (const home of [env.ORACLE_HOME]) if (home) add(win.join(home, 'bin'), 'oracle-home');

  const drives = Array.from(new Set([env.SystemDrive || 'C:', 'D:']));
  const roots = drives.flatMap((d) => [`${d}\\`, `${d}\\oracle`, `${d}\\Oracle`, `${d}\\Program Files\\Oracle`, `${d}\\Program Files (x86)\\Oracle`]);
  for (const root of roots) {
    for (const name of io.listDirs(root)) {
      if (/instantclient/i.test(name)) add(win.join(root, name), 'folder');
    }
  }
  return Array.from(found.values());
}

/** O Instant Client precisa do Visual C++ Redistributable x64 (2015-2022): sem ele o oci.dll não carrega (DPI-1047). */
export function hasVcRuntime(env: NodeJS.ProcessEnv = process.env, io: OracleClientFs = realFs): boolean {
  const root = env.SystemRoot || env.windir || 'C:\\Windows';
  return io.isFile(win.join(root, 'System32', 'vcruntime140.dll'));
}

export function detectOracleClient(env: NodeJS.ProcessEnv = process.env, io: OracleClientFs = realFs): OracleClientDetection {
  if (process.platform !== 'win32' && io === realFs) return { supported: false, clients: [], vcRuntime: null };
  return { supported: true, clients: findOracleClients(env, io), vcRuntime: hasVcRuntime(env, io) };
}
