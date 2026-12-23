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

export interface LocalExternalDb {
  host: string;
  port: number;
  /** De qual configuração veio o endereço */
  from: 'WTA' | 'WSH';
  /** O host e a porta aceitam conexão agora */
  reachable: boolean;
}

export interface LocalRoutineService {
  name: string;
  /** Versões que o WTA baixou, da mais antiga para a mais nova; vazio: não achado */
  versions: string[];
  /** Só para quem usa a rotina; faltar não impede o WSH de subir */
  optional?: boolean;
}

export interface LocalWshCertificate {
  /** cacerts do Java que o WSH usa */
  cacerts: string;
  /** keytool do mesmo Java, quando existe */
  keytool?: string;
  found: boolean;
  alias?: string;
  /** Validade como está no certificado */
  validTo?: string;
  expired?: boolean;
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
    /** tnsnames.ora das Configurações e se o arquivo existe */
    tnsnamesPath?: string;
    tnsnamesFound?: boolean;
    /**
     * Sem OracleService<SID> neste Windows, o banco que o WTA (ou o WSH) instalado usa: container do Docker/WSL ou outro
     * servidor. O Hub não liga nem para esse banco; só confere se ele atende.
     */
    external?: LocalExternalDb;
  };
  wta: {
    service?: LocalServiceInfo;
    /** Pasta da instalação, quando encontrada */
    root?: string;
    httpPort?: number;
    sshPort?: number;
    /** A porta HTTP aceita conexão agora (serviço, karaf.bat ou outro processo na mesma porta) */
    httpOpen: boolean;
    /** A API de login responde (undefined: porta fechada ou ainda conferindo). Falso: WTA carregando, travado ou sem a configuração inicial */
    loginReady?: boolean;
    /** JDK fixado no script de início da instalação */
    javaHome?: string;
    /** Mensageria (Artemis) que o instalador do WTA cria junto */
    artemis?: LocalServiceInfo;
    /** Serviços da rotina 801 que o WSH exige, achados na pasta do WTA (undefined: não deu para conferir) */
    routineServices?: LocalRoutineService[];
  };
  wsh: {
    service?: LocalServiceInfo;
    /** Pasta da instalação (winthor-integracao-core), quando encontrada */
    root?: string;
    /** db.datasource.url do dbConfig.properties, sem usuário nem senha */
    dbUrl?: string;
    /** O host e a porta dessa URL aceitam conexão agora (undefined: não deu para conferir) */
    dbReachable?: boolean;
    /** Log principal, quando o arquivo existe */
    logFile?: string;
    /** Certificado dos serviços internos no Java do WSH (undefined: não deu para conferir) */
    certificate?: LocalWshCertificate;
  };
}

/** Nomes fixos dos instaladores do WTA e do WSH; os do Oracle mudam com o SID e o home, por isso vão por padrão. */
export const LOCAL_WTA_SERVICE = 'WinThor';
export const LOCAL_WSH_SERVICE = 'winthor-integracao-core';
export const LOCAL_ARTEMIS_SERVICE = 'artemis-service';
export const LOCAL_SERVICE_PATTERNS = ['OracleService*', '*TNSListener', LOCAL_WTA_SERVICE, LOCAL_WSH_SERVICE, LOCAL_ARTEMIS_SERVICE];

/**
 * Serviços da rotina 801 que o WSH exige e a pasta (dentro de `data/downloads` do WTA) onde o Karaf guarda as versões
 * que baixou para instalar cada um.
 */
export const LOCAL_ROUTINE_SERVICES = [
  { name: 'winthor-integracao-2650', folder: 'br/com/pcsist/winthor/rotina/winthor-integracao-2650-features' },
  { name: 'winthor-integracao-config', folder: 'br/com/totvs/integracao/winthor-integracao-config-service' },
  { name: 'winthor-integracao-2660', folder: 'br/com/pcsist/winthor/rotina/winthor-integracao-2660-features', optional: true }
];

/** Ordena versões numéricas ("1.9.0" antes de "1.10.0"), sem o que não parece versão. */
export function sortVersions(names: string[]): string[] {
  return names.filter((n) => /^\d+(\.\d+)+/.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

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
export function pickLocalWinthorServices(services: LocalServiceInfo[]): { oracle: Pick<LocalWinthorStatus['oracle'], 'service' | 'listener' | 'sid'>; wsh: { service?: LocalServiceInfo }; wtaService?: LocalServiceInfo; artemis?: LocalServiceInfo } {
  const by = (test: (name: string) => boolean) => services.filter((s) => test(s.name));
  const oracleService = prefer(by((n) => /^OracleService.+/i.test(n)));
  return {
    oracle: {
      service: oracleService,
      listener: prefer(by((n) => /TNSListener$/i.test(n))),
      sid: oracleService?.name.replace(/^OracleService/i, '')
    },
    wtaService: services.find((s) => s.name.toLowerCase() === LOCAL_WTA_SERVICE.toLowerCase()),
    artemis: services.find((s) => s.name.toLowerCase() === LOCAL_ARTEMIS_SERVICE),
    wsh: { service: services.find((s) => s.name.toLowerCase() === LOCAL_WSH_SERVICE.toLowerCase()) }
  };
}

export type LocalWinthorStatusResponse = { success: true; status: LocalWinthorStatus } | { success: false; error: string };

/** Host e porta de uma URL JDBC do Oracle (`@//h:p/servico`, `@h:p/servico` ou `@h:p:sid`); porta ausente vale 1521. */
export function jdbcOracleEndpoint(url: string | undefined): { host: string; port: number } | undefined {
  const m = /@\/{0,2}([^\s:/,()=@]+)(?::(\d{1,5}))?/.exec(url ?? '');
  if (!m) return undefined;
  const port = m[2] ? Number(m[2]) : 1521;
  return port >= 1 && port <= 65535 ? { host: m[1], port } : undefined;
}

/**
 * db.datasource.url do dbConfig.properties do WSH, só o endereço: o que vier entre "thin:" e "@" (usuário/senha, que
 * a URL do Oracle aceita ali) é descartado.
 * O WSH regrava o arquivo no formato do Java, com `\:` no lugar de `:`: sem desfazer isso a senha não era descartada e a
 * porta não era lida.
 */
export function wshDbUrlFromProperties(text: string): string | undefined {
  const line = text.split(/\r?\n/).find((l) => /^\s*db\.datasource\.url\s*[=:]/.test(l));
  const value = line?.replace(/^\s*db\.datasource\.url\s*[=:]\s*/, '').trim();
  if (!value) return undefined;
  return value.replace(/\\(.)/g, '$1').replace(/(jdbc:oracle:thin:)[^@]*@/i, '$1@');
}
