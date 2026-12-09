import { execFile } from 'child_process';
import net from 'net';
import { promisify } from 'util';
import type { AppSettings } from '../../../shared/types';
import {
  LOCAL_SERVICE_PATTERNS,
  parseGetServiceJson,
  pickLocalWinthorServices,
  type LocalServiceInfo,
  type LocalWinthorStatus,
  type LocalWinthorStatusResponse
} from '../../../shared/localWinthorEnv';
import { getKarafInstallStatus, readKarafInstallInfo } from '../karaf/karafInstallInfo';

const execFileAsync = promisify(execFile);

/** Pasta padrão do instalador do WinThor Anywhere: só a primeira tentativa quando a pasta do Karaf não está configurada. */
const DEFAULT_WTA_ROOT = 'C:\\pcsist\\produtos\\winthor';

/** Os padrões são constantes do app (nunca texto do usuário), então podem ir direto na linha do PowerShell. */
async function queryServices(): Promise<LocalServiceInfo[]> {
  const names = LOCAL_SERVICE_PATTERNS.map((p) => `'${p}'`).join(',');
  const command = `Get-Service -Name ${names} -ErrorAction SilentlyContinue | Select-Object Name,DisplayName,@{n='Status';e={[int]$_.Status}} | ConvertTo-Json -Compress`;
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { timeout: 8000, windowsHide: true });
  return parseGetServiceJson(stdout);
}

function portOpen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(800, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

/** Estado do ambiente WinThor instalado no Windows: serviços do banco, do WTA e do WSH e as portas do WTA. */
export async function getLocalWinthorStatus(settings: Pick<AppSettings, 'karafPath' | 'karafEnvironment'>): Promise<LocalWinthorStatusResponse> {
  if (process.platform !== 'win32') {
    const status: LocalWinthorStatus = { supported: false, note: 'O ambiente local é lido dos serviços do Windows; este Hub não está rodando no Windows.', oracle: {}, wta: { httpOpen: false }, wsh: {} };
    return { success: true, status };
  }
  try {
    const picked = pickLocalWinthorServices(await queryServices());
    const configured = getKarafInstallStatus(settings);
    const install = configured.success && configured.info.found ? configured.info : readKarafInstallInfo(DEFAULT_WTA_ROOT);
    const httpPort = install.found ? install.httpPort : undefined;
    return {
      success: true,
      status: {
        supported: true,
        oracle: picked.oracle,
        wta: {
          service: picked.wtaService,
          root: install.found ? install.root : undefined,
          httpPort,
          sshPort: install.found ? install.sshPort : undefined,
          httpOpen: httpPort ? await portOpen(httpPort) : false
        },
        wsh: picked.wsh
      }
    };
  } catch (err) {
    return { success: false, error: `Não consegui ler os serviços do Windows: ${(err as Error).message}` };
  }
}
