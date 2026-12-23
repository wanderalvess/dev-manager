import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import net from 'net';
import { promisify } from 'util';
import type { AppSettings } from '../../../shared/types';
import {
  LOCAL_ROUTINE_SERVICES,
  LOCAL_SERVICE_PATTERNS,
  jdbcOracleEndpoint,
  parseGetServiceJson,
  pickLocalWinthorServices,
  sortVersions,
  wshDbUrlFromProperties,
  type LocalExternalDb,
  type LocalRoutineService,
  type LocalServiceInfo,
  type LocalWinthorStatus,
  type LocalWinthorStatusResponse
} from '../../../shared/localWinthorEnv';
import { parseWtaCoreData, type WtaDbSuggestion } from '../../../shared/localWshInstall';
import { getKarafInstallStatus, readKarafInstallInfo } from '../karaf/karafInstallInfo';
import { createLoginWatch } from './wtaLoginProbe';
import { readWshCertificate } from './wshTruststore';

const execFileAsync = promisify(execFile);
const watchLogin = createLoginWatch();

/** Pasta padrão do instalador do WinThor Anywhere: só a primeira tentativa quando a pasta do Karaf não está configurada. */
const DEFAULT_WTA_ROOT = 'C:\\pcsist\\produtos\\winthor';

/**
 * Os padrões são constantes do app (nunca texto do usuário), então podem ir direto na linha do PowerShell.
 * O `exit 0` é necessário: um nome sem serviço (ex.: `WinThor` numa máquina sem WTA) deixa `$?` falso mesmo com
 * `SilentlyContinue`, e o `powershell -Command` sairia com código 1, derrubando a leitura justamente no caso "sem WTA".
 * O `catch` mantém o código 1 numa falha de verdade, que senão apareceria na tela como "nenhum serviço".
 */
async function queryServices(): Promise<LocalServiceInfo[]> {
  const names = LOCAL_SERVICE_PATTERNS.map((p) => `'${p}'`).join(',');
  const command = `try { Get-Service -Name ${names} -ErrorAction SilentlyContinue | Select-Object Name,DisplayName,@{n='Status';e={[int]$_.Status}} | ConvertTo-Json -Compress; exit 0 } catch { [Console]::Error.WriteLine($_); exit 1 }`;
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { timeout: 8000, windowsHide: true });
  return parseGetServiceJson(stdout);
}

export function portOpen(port: number): Promise<boolean> {
  return tcpOpen('127.0.0.1', port);
}

/** Algo aceita conexão TCP neste host e porta? (`localhost` vira 127.0.0.1 para não cair no ::1 de um proxy do WSL) */
export function tcpOpen(host: string, port: number, timeoutMs = 800): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: host.toLowerCase() === 'localhost' ? '127.0.0.1' : host, port });
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

const WSH_FOLDER = 'winthor-integracao-core';

/** Instalação do WSH: irmã da pasta do WTA (o instalador põe as duas em produtos\\) ou a padrão. Só leitura. */
function readWshInstall(wtaRoot: string | undefined): Pick<LocalWinthorStatus['wsh'], 'root' | 'dbUrl' | 'logFile'> {
  const candidates = [wtaRoot && path.join(path.dirname(wtaRoot), WSH_FOLDER), path.join(path.dirname(DEFAULT_WTA_ROOT), WSH_FOLDER)].filter((c): c is string => Boolean(c));
  const root = candidates.find((c) => fs.existsSync(c));
  if (!root) return {};
  let dbUrl: string | undefined;
  try {
    dbUrl = wshDbUrlFromProperties(fs.readFileSync(path.join(root, 'dbConfig.properties'), 'utf-8'));
  } catch {
    dbUrl = undefined;
  }
  const logFile = path.join(root, 'logs', `${WSH_FOLDER}.out.log`);
  return { root, dbUrl, logFile: fs.existsSync(logFile) ? logFile : undefined };
}

/** Confere se o banco da URL do dbConfig.properties do WSH aceita conexão (um WSH com banco fora fica tentando por horas). */
async function withWshDbReachable(wsh: LocalWinthorStatus['wsh']): Promise<LocalWinthorStatus['wsh']> {
  const endpoint = jdbcOracleEndpoint(wsh.dbUrl);
  return endpoint ? { ...wsh, dbReachable: await tcpOpen(endpoint.host, endpoint.port, 1500) } : wsh;
}

/** O banco que o WTA usa (core.data.json) ou, sem ele, o do WSH, quando não há Oracle instalado como serviço aqui. */
async function readExternalDb(wtaRoot: string | undefined, wshDbUrl: string | undefined): Promise<LocalExternalDb | undefined> {
  const wtaDb = wtaRoot ? readWtaDbFile(wtaRoot) : undefined;
  const endpoint = wtaDb ?? jdbcOracleEndpoint(wshDbUrl);
  if (!endpoint) return undefined;
  const { host, port } = endpoint;
  return { host, port, from: wtaDb ? 'WTA' : 'WSH', reachable: await tcpOpen(host, port, 1500) };
}

/**
 * Versões dos serviços da rotina 801 que o WTA já baixou. A pasta `data` é do Karaf e pode ter sido limpa: sem
 * `data/downloads` devolve undefined ("não deu para conferir"), que é diferente de "não está instalado".
 */
export function readRoutineServices(wtaRoot: string): LocalRoutineService[] | undefined {
  const downloads = path.join(wtaRoot, 'data', 'downloads');
  if (!fs.existsSync(downloads)) return undefined;
  return LOCAL_ROUTINE_SERVICES.map(({ name, folder, optional }) => {
    try {
      return { name, optional, versions: sortVersions(fs.readdirSync(path.join(downloads, folder))) };
    } catch {
      return { name, optional, versions: [] };
    }
  });
}

/** Banco que o WTA instalado usa (core.data.json), para o formulário do WSH sugerir o mesmo. Sem senha. */
export function readWtaDbSuggestion(settings: Pick<AppSettings, 'karafPath' | 'karafEnvironment'>): WtaDbSuggestion | undefined {
  if (process.platform !== 'win32') return undefined;
  const configured = getKarafInstallStatus(settings);
  const install = configured.success && configured.info.found ? configured.info : readKarafInstallInfo(DEFAULT_WTA_ROOT);
  return install.found ? readWtaDbFile(install.root) : undefined;
}

/** O banco do core.data.json de uma pasta do WTA; undefined sem o arquivo ou com ele ilegível. */
export function readWtaDbFile(root: string): WtaDbSuggestion | undefined {
  try {
    return parseWtaCoreData(fs.readFileSync(path.join(root, 'etc', 'br.com.pcsist.winthor.core.data.json'), 'utf-8'));
  } catch {
    return undefined;
  }
}

/** Pasta do WSH instalado neste Windows (para a atualização do jar), ou undefined. */
export function findLocalWshRoot(settings: Pick<AppSettings, 'karafPath' | 'karafEnvironment'>): string | undefined {
  if (process.platform !== 'win32') return undefined;
  const configured = getKarafInstallStatus(settings);
  return readWshInstall(configured.success && configured.info.found ? configured.info.root : undefined).root;
}

/** Estado do ambiente WinThor instalado no Windows: serviços do banco, do WTA e do WSH e as portas do WTA. */
export async function getLocalWinthorStatus(settings: Pick<AppSettings, 'karafPath' | 'karafEnvironment' | 'oracleTnsnamesPath'>): Promise<LocalWinthorStatusResponse> {
  if (process.platform !== 'win32') {
    const status: LocalWinthorStatus = { supported: false, note: 'O ambiente local é lido dos serviços do Windows; este Hub não está rodando no Windows.', oracle: {}, wta: { httpOpen: false }, wsh: {} };
    return { success: true, status };
  }
  try {
    const picked = pickLocalWinthorServices(await queryServices());
    const configured = getKarafInstallStatus(settings);
    const install = configured.success && configured.info.found ? configured.info : readKarafInstallInfo(DEFAULT_WTA_ROOT);
    const httpPort = install.found ? install.httpPort : undefined;
    const tnsnames = (settings.oracleTnsnamesPath ?? '').trim();
    // Juntas: com o banco do WSH fora, a conferência dele gasta o tempo limite inteiro
    const wshInstall = readWshInstall(install.found ? install.root : undefined);
    const [httpOpen, wsh, external] = await Promise.all([
      httpPort ? portOpen(httpPort) : false,
      withWshDbReachable({ ...picked.wsh, ...wshInstall }),
      picked.oracle.service ? undefined : readExternalDb(install.found ? install.root : undefined, wshInstall.dbUrl)
    ]);
    return {
      success: true,
      status: {
        supported: true,
        oracle: { ...picked.oracle, tnsnamesPath: tnsnames || undefined, tnsnamesFound: tnsnames ? fs.existsSync(tnsnames) : undefined, external },
        wta: {
          service: picked.wtaService,
          root: install.found ? install.root : undefined,
          httpPort,
          sshPort: install.found ? install.sshPort : undefined,
          httpOpen,
          loginReady: watchLogin(httpPort, httpOpen),
          javaHome: install.found ? install.javaHome : undefined,
          artemis: picked.artemis,
          routineServices: install.found ? readRoutineServices(install.root) : undefined
        },
        wsh: { ...wsh, certificate: readWshCertificate(wsh.root, install.found ? install.root : undefined) }
      }
    };
  } catch (err) {
    return { success: false, error: `Não consegui ler os serviços do Windows: ${(err as Error).message}` };
  }
}
