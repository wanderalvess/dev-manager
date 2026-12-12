import { execFile } from 'child_process';
import { promisify } from 'util';
import { ipcMain } from 'electron';
import { LocalExtrasService } from '../../services/winthor/LocalExtrasService';
import { extractArchiveTree, extractFromArchive } from '../../services/wsh/sevenZipExtract';
import { parseGetServiceJson } from '../../../shared/localWinthorEnv';
import type { LocalExtraId } from '../../../shared/localExtras';
import { safeSend } from '../../utils/ipcSend';
import type { IpcContext } from '../ipcContext';

const execFileAsync = promisify(execFile);
const powershell = async (command: string) => (await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { timeout: 15000, windowsHide: true })).stdout;

/** Complementos do ambiente local para a integração do PDV (local-extras:*). */
export function registerLocalExtrasHandlers(ctx: IpcContext): void {
  const { mainWindow } = ctx;
  const progress = (p: unknown) => safeSend(mainWindow, 'local-extras:progress', p);
  const service = new LocalExtrasService({
    // Os padrões e os nomes das variáveis são constantes do app (nunca texto do usuário), então vão direto na linha do PowerShell
    services: async (patterns) => {
      if (process.platform !== 'win32') return [];
      const test = patterns.map((p) => `$_.Name -like '${p}' -or $_.DisplayName -like '${p}'`).join(' -or ');
      const out = await powershell(`Get-Service | Where-Object { ${test} } | Select-Object Name,DisplayName,@{n='Status';e={[int]$_.Status}} | ConvertTo-Json -Compress`);
      return parseGetServiceJson(out);
    },
    isAdmin: () => ctx.windowsService.checkAdminPrivileges(),
    query: async (file, args) => {
      try {
        return (await execFileAsync(file, args, { timeout: 15000, windowsHide: true, shell: process.platform === 'win32' })).stdout;
      } catch {
        return '';
      }
    },
    envVars: async (names) => {
      if (process.platform !== 'win32') return [];
      const list = names.map((n) => `'${n}'`).join(',');
      const out = await powershell(`${list} | Where-Object { [Environment]::GetEnvironmentVariable($_,'Machine') -or [Environment]::GetEnvironmentVariable($_,'User') }`);
      return out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    },
    extractFiles: (archive, outDir, patterns) => extractFromArchive(archive, outDir, patterns, 300000),
    extractTree: (archive, outDir) => extractArchiveTree(archive, outDir),
    run: (file, args, cwd) =>
      new Promise((resolve) => {
        execFile(file, args, { cwd, timeout: 30 * 60 * 1000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
          const code = (err as { code?: unknown } | null)?.code;
          resolve({ code: err ? (typeof code === 'number' ? code : 1) : 0, output: `${stdout}\n${stderr}` });
        });
      })
  });

  ipcMain.handle('local-extras:status', async () => service.status());
  ipcMain.handle('local-extras:install', async (_, id: LocalExtraId, file: string) => service.install(id, file, progress));
}
