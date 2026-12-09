/**
 * Ambiente WinThor instalado direto no Windows (decisão 0006): banco Oracle, WTA e WSH como serviços do Windows.
 * Aqui ficam o formato do estado e a leitura pura da lista de serviços; quem consulta o Windows é
 * `main/services/winthor/localWinthorStatus.ts`. Só leitura.
 */

import type { ServiceState } from './types';

export interface LocalServiceInfo {
  name: string;
  displayName?: string;
  state: ServiceState;
}

export interface LocalWinthorStatus {
  /** false fora do Windows (servidor headless, Linux): não há serviços para ler. */
  supported: boolean;
  note?: string;
  oracle: {
    /** OracleService<SID> */
    service?: LocalServiceInfo;
    /** O serviço cujo nome termina em TNSListener */
    listener?: LocalServiceInfo;
    sid?: string;
  };
  wta: {
    service?: LocalServiceInfo;
    /** Pasta da instalação, quando encontrada */
    root?: string;
    httpPort?: number;
    sshPort?: number;
    /** A porta HTTP aceita conexão agora (serviço, karaf.bat ou outro processo na mesma porta) */
    httpOpen: boolean;
  };
  wsh: { service?: LocalServiceInfo };
}

/** Nomes fixos dos instaladores do WTA e do WSH; os do Oracle mudam com o SID e o home, por isso vão por padrão. */
export const LOCAL_WTA_SERVICE = 'WinThor';
export const LOCAL_WSH_SERVICE = 'winthor-integracao-core';
export const LOCAL_SERVICE_PATTERNS = ['OracleService*', '*TNSListener', LOCAL_WTA_SERVICE, LOCAL_WSH_SERVICE];

/** System.ServiceProcess.ServiceControllerStatus (o Get-Service devolve o número quando convertido com [int]). */
const STATE_BY_CODE: Record<number, ServiceState> = { 1: 'STOPPED', 2: 'START_PENDING', 3: 'STOP_PENDING', 4: 'RUNNING' };

/** Lê o JSON do `Get-Service ... | ConvertTo-Json` (um objeto quando há só um serviço, lista quando há vários). */
export function parseGetServiceJson(stdout: string): LocalServiceInfo[] {
  const text = stdout.trim();
  if (!text) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  const rows = Array.isArray(parsed) ? parsed : [parsed];
  const out: LocalServiceInfo[] = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const r = row as { Name?: unknown; DisplayName?: unknown; Status?: unknown };
    if (typeof r.Name !== 'string' || !r.Name) continue;
    out.push({
      name: r.Name,
      displayName: typeof r.DisplayName === 'string' ? r.DisplayName : undefined,
      state: STATE_BY_CODE[Number(r.Status)] ?? 'UNKNOWN'
    });
  }
  return out;
}

const isUp = (s: LocalServiceInfo) => s.state === 'RUNNING' || s.state === 'START_PENDING';
/** Com mais de um candidato (duas instâncias do Oracle), fica com o que está rodando. */
const prefer = (list: LocalServiceInfo[]) => list.find(isUp) ?? list[0];

/** Separa da lista os serviços de cada peça do ambiente. */
export function pickLocalWinthorServices(services: LocalServiceInfo[]): Pick<LocalWinthorStatus, 'oracle' | 'wsh'> & { wtaService?: LocalServiceInfo } {
  const by = (test: (name: string) => boolean) => services.filter((s) => test(s.name));
  const oracleService = prefer(by((n) => /^OracleService.+/i.test(n)));
  return {
    oracle: {
      service: oracleService,
      listener: prefer(by((n) => /TNSListener$/i.test(n))),
      sid: oracleService?.name.replace(/^OracleService/i, '')
    },
    wtaService: services.find((s) => s.name.toLowerCase() === LOCAL_WTA_SERVICE.toLowerCase()),
    wsh: { service: services.find((s) => s.name.toLowerCase() === LOCAL_WSH_SERVICE.toLowerCase()) }
  };
}

export type LocalWinthorStatusResponse = { success: true; status: LocalWinthorStatus } | { success: false; error: string };
