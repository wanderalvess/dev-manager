import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import type { AppSettings } from '../../../shared/types';
import { WINTHOR_DESKTOP_DIR, type LocalDesktopStatus, type OracleClient32 } from '../../../shared/localWinthorDesktop';
import { findOracleClients } from '../../utils/oracleClientDetect';
import { isWinthorStartRunning } from '../routines/winthorStartClient';

const execFileAsync = promisify(execFile);
const IMAGE_FILE_MACHINE_I386 = 0x14c;

/** A DLL é de 32 bits? (campo Machine do cabeçalho PE) */
export function isPe32Bit(file: string): boolean {
  let fd: number | undefined;
  try {
    fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(4096);
    const read = fs.readSync(fd, head, 0, head.length, 0);
    const pe = head.readUInt32LE(60);
    return pe + 6 <= read && head.readUInt32LE(pe) === 0x4550 && head.readUInt16LE(pe + 4) === IMAGE_FILE_MACHINE_I386;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/** Pastas do Oracle Client registradas por instaladores de 32 bits: o PATH do Hub é o de quando ele abriu. */
async function registryOracleDirs(): Promise<string[]> {
  try {
    const { stdout } = await execFileAsync('reg.exe', ['query', 'HKLM\\SOFTWARE\\WOW6432Node\\ORACLE', '/s', '/v', 'ORACLE_HOME'], { timeout: 4000, windowsHide: true });
    return [...stdout.matchAll(/ORACLE_HOME\s+REG_\w+\s+(.+)/g)].map((m) => path.join(m[1].trim(), 'bin'));
  } catch {
    return [];
  }
}

/** O menu é um programa de 32 bits: a oci.dll de 64 bits, que o Hub usa em Banco de Dados, não serve para ele. */
export async function findOracleClient32(extraDirs: () => Promise<string[]> = registryOracleDirs, known = findOracleClients): Promise<OracleClient32> {
  const dlls = [...known().map((c) => c.dir), ...(await extraDirs())].map((dir) => path.join(dir, 'oci.dll')).filter((f) => fs.existsSync(f));
  if (dlls.some(isPe32Bit)) return 'found';
  return dlls.length ? 'only64' : 'missing';
}

/** O WinThor desktop desta máquina. Do Winthor.ini só se confere a existência. */
export async function readDesktopStatus(
  settings: Pick<AppSettings, 'winthorStartPort' | 'winthorDesktopActivatedAt'>,
  dir = WINTHOR_DESKTOP_DIR
): Promise<LocalDesktopStatus> {
  const has = (...parts: string[]) => fs.existsSync(path.join(dir, 'Prod', ...parts));
  const [oracleClient, startRunning] = await Promise.all([findOracleClient32(), isWinthorStartRunning(settings.winthorStartPort || 9195)]);
  return { menu: has('PCINF000.EXE'), lib: has('Lib', 'midas.dll'), ini: has('Winthor.ini'), oracleClient, startRunning, activatedAt: settings.winthorDesktopActivatedAt || undefined };
}
