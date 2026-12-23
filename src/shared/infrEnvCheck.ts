/**
 * Verificar um ambiente do INFR-Docker (Assistente do ambiente → Verificar ambiente): o estado de cada
 * container (oracle/wta/wsh-<nome>), as últimas linhas do log, se o WTA responde e os mesmos testes
 * como comandos para copiar ou abrir no terminal.
 */
import { oracleBootFailure } from './infrOracleBoot';
import { classFailure } from './infrClassFailure';
import { wtaLoginAnswered } from './infrEnvStart';
import { describeDeadlock, type WtaDeadlock } from './infrDeadlock';
import type { BuildLogReport } from './infrBuildLog';
import type { InfrHttpProbe, InfrPostItem } from './infrPostCheck';
import { isValidEnvName } from './infrWinthorVersion';

export type InfrRole = 'oracle' | 'wta' | 'wsh';
export const INFR_ROLES: InfrRole[] = ['oracle', 'wta', 'wsh'];
export const INFR_ROLE_LABEL: Record<InfrRole, string> = { oracle: 'Banco Oracle', wta: 'WTA', wsh: 'WSH' };

export interface InfrContainerCheck {
  role: InfrRole;
  container: string;
  exists: boolean;
  /** running, restarting, exited, created, dead… */
  state?: string;
  /** healthy, unhealthy, starting (só quando a imagem tem healthcheck) */
  health?: string;
  restarts?: number;
  startedAt?: string;
  image?: string;
  /** Código de saída da última parada (docker inspect State.ExitCode); só vale com o container parado */
  exitCode?: number;
  /** O kernel matou o container por falta de memória (State.OOMKilled) */
  oomKilled?: boolean;
  /** Quando parou pela última vez (State.FinishedAt); ausente se nunca parou */
  finishedAt?: string;
  /** Erro do Docker ao subir ou parar o container (State.Error) */
  stateError?: string;
  /** Linhas do entrypoint do INFR-Docker ([OK]/[WARN]/[ERRO]/[AGUARDANDO]) e erros do `tail` que sustenta o container */
  entryLines?: string[];
  /** log4j2.rootLogger.level do WTA (etc/org.ops4j.pax.logging.cfg), em maiúsculas; ausente se não deu para ler */
  logLevel?: string;
  /** Containers que publicam a porta do console do Karaf (8101) no host */
  portOwners?: string[];
  /** Portas publicadas, como o docker port mostra (8080/tcp -> 0.0.0.0:8087) */
  ports: string[];
  logTail: string[];
  /** Linhas (com a hora, docker logs --timestamps) do log inteiro que mostram o Karaf travado: bundles que estouraram o tempo, pacotes em transição */
  stuck?: string[];
  /** Primeiras linhas (com a hora) da subida atual do WTA com erro do Oracle; ver infrOracleBoot.ts */
  dbErrors?: string[];
  /** Classe que faltou a um bundle e contexto que não foi criado, na subida atual do WTA */
  classErrors?: string[];
  /** Threads do WTA presas uma na outra; só é lido com a raiz respondendo e o login fora */
  deadlock?: WtaDeadlock;
}

export type InfrEnvStatus = 'ok' | 'starting' | 'fail' | 'missing';

export interface InfrEnvCheck {
  success: boolean;
  error?: string;
  name?: string;
  distro?: string;
  checkedAt?: string;
  containers: InfrContainerCheck[];
  wtaHttp?: { url: string; status?: number; error?: string };
  /** Fim do log do build (new_version_env.sh), quando a criação foi aberto por este Hub nesta distro */
  buildLog?: BuildLogReport;
  summary?: { status: InfrEnvStatus; title: string; detail: string };
  /** Rota de login do WTA (sem credencial): 404 é a autenticação que ainda não subiu */
  wtaLogin?: InfrHttpProbe;
  /** Validação depois da criação: banco, ordem de subida, Karaf, login e WSH */
  post?: InfrPostItem[];
}

export type InfrCheckCommandId = 'ps' | 'logs-oracle' | 'logs-wta' | 'logs-wsh' | 'wta-http' | 'karaf-client' | 'oracle-locks' | 'truststore-wta' | 'truststore-wsh' | 'fix-log-level';

export interface InfrCheckCommand {
  id: InfrCheckCommandId;
  label: string;
  command: string;
  /** Altera algo no ambiente: a tela só mostra para copiar, o Hub nunca executa */
  copyOnly?: boolean;
}

/** Pasta do WTA e arquivo de log do Karaf dentro do container (entrypoint.sh do INFR-Docker, lido em 2026-12-08). */
export const WTA_HOME = '/opt/pcsist/produtos/winthor';
export const WTA_LOG_CFG = `${WTA_HOME}/etc/org.ops4j.pax.logging.cfg`;
/**
 * Truststore (cacerts) do JDK de cada container, onde o INFR-Docker importa a CA do proxy de inspeção SSL
 * (`import_ca_certs.sh`, alias `ca-<arquivo>`). O WTA usa o JDK do próprio produto; o WSH, o `/opt/java/openjdk`.
 */
export const WTA_JDK_HOME = '/opt/pcsist/produtos/winthor-jdk';
export const WTA_CACERTS = `${WTA_JDK_HOME}/jre/lib/security/cacerts`;
export const WSH_CACERTS = '/opt/java/openjdk/lib/security/cacerts';
export const WSH_KEYTOOL = '/opt/java/openjdk/bin/keytool';

/** Lista só as CAs extras (alias ca-*) do cacerts de um container; só leitura (a senha é a padrão pública, changeit). */
export function truststoreCommand(container: string, keytool: string, cacerts: string, label: string): string {
  return `docker exec ${container} sh -c "${keytool} -list -keystore ${cacerts} -storepass changeit | grep -i '^ca-' || echo 'Nenhuma CA extra no truststore do ${label}'"`;
}

/** Porta do console SSH do Karaf que o INFR-Docker publica no host na versão padrão. */
export const KARAF_HOST_PORT = 8101;

/**
 * Lê `log4j2.rootLogger.level` do WTA: `docker cp ... -` devolve um tar do arquivo e funciona com o container parado.
 * Sem tar na distro ou sem o arquivo, a saída vem vazia e o nível fica desconhecido.
 */
export function logLevelProbeCommand(container: string): string {
  return `docker cp ${container}:${WTA_LOG_CFG} - 2>/dev/null | tar -xO 2>/dev/null | grep -E '^log4j2.rootLogger.level' | head -n 1`;
}

/** Nível de log (TRACE, DEBUG, INFO...) pela linha `log4j2.rootLogger.level = X`. */
export function parseLogLevel(lines: string[]): string | undefined {
  for (const l of lines) {
    const m = /^log4j2\.rootLogger\.level\s*=\s*([A-Za-z]+)/.exec(l.trim());
    if (m) return m[1].toUpperCase();
  }
  return undefined;
}

/** Comandos de verificação de um ambiente, os mesmos que a tela mostra para copiar e o Executar abre. */
export function infrCheckCommands(name: string, wtaPort?: number): InfrCheckCommand[] {
  if (!isValidEnvName(name)) return [];
  const n = name.trim();
  const list: InfrCheckCommand[] = [
    { id: 'ps', label: 'Containers e estado', command: `docker ps -a --filter name=${n}` },
    { id: 'logs-oracle', label: 'Log do banco', command: `docker logs --tail 200 -f oracle-${n}` },
    { id: 'logs-wta', label: 'Log do WTA', command: `docker logs --tail 200 -f wta-${n}` },
    { id: 'logs-wsh', label: 'Log do WSH', command: `docker logs --tail 200 -f wsh-${n}` },
    // Console do Karaf do ambiente certo: não depende da porta do host, que pode ser de outro ambiente
    { id: 'karaf-client', label: 'Console do Karaf deste ambiente', command: `docker exec -it -e JAVA_HOME=${WTA_JDK_HOME} wta-${n} ${WTA_HOME}/bin/client` },
    { id: 'oracle-locks', label: 'Sessões e objetos bloqueados do banco (só leitura)', command: oracleLocksCommand(n) },
    { id: 'truststore-wta', label: 'CAs extras no truststore do WTA (só leitura)', command: truststoreCommand(`wta-${n}`, `${WTA_JDK_HOME}/bin/keytool`, WTA_CACERTS, 'WTA') },
    { id: 'truststore-wsh', label: 'CAs extras no truststore do WSH (só leitura)', command: truststoreCommand(`wsh-${n}`, WSH_KEYTOOL, WSH_CACERTS, 'WSH') },
    {
      id: 'fix-log-level',
      label: 'Baixar o nível de log do WTA para INFO (altera o container)',
      command: fixLogLevelCommand(n),
      copyOnly: true
    }
  ];
  if (wtaPort && Number.isInteger(wtaPort) && wtaPort > 0 && wtaPort <= 65535) {
    list.push({ id: 'wta-http', label: 'WTA responde', command: `curl -s -o /dev/null -w '%{http_code}\\n' http://localhost:${wtaPort}/` });
  }
  return list;
}

/** Porta do Windows ligada à 8080 do WTA, pelas linhas do docker port. */
export function wtaHostPort(ports: string[]): number | undefined {
  for (const line of ports) {
    const m = /^8080\/tcp\s*->\s*[^\s]*:(\d{2,5})\s*$/.exec(line.trim());
    if (m) return parseInt(m[1], 10);
  }
  return undefined;
}

/**
 * Lê a saída do script de verificação: para cada container um bloco `@@c <nome>`, a linha do
 * docker inspect (`estado|health|reinícios|início|imagem|saída|OOM|fim|erro` ou MISSING), `@@ports` e `@@logs`.
 */
export function parseEnvCheckOutput(output: string, name: string): InfrContainerCheck[] {
  type Block = { inspect: string; ports: string[]; logs: string[]; stuck: string[]; db: string[]; cls: string[]; entry: string[]; level: string[]; owners: string[] };
  const blocks = new Map<string, Block>();
  let current: Block | null = null;
  let section: 'inspect' | 'ports' | 'logs' | 'stuck' | 'db' | 'cls' | 'entry' | 'level' | 'owners' = 'inspect';
  for (const raw of output.split(/\r?\n/)) {
    const line = raw.replace(/\x1b\[[0-9;]*m/g, ''); // eslint-disable-line no-control-regex
    const head = /^@@c (\S+)$/.exec(line.trim());
    if (head) {
      current = { inspect: '', ports: [], logs: [], stuck: [], db: [], cls: [], entry: [], level: [], owners: [] };
      blocks.set(head[1], current);
      section = 'inspect';
      continue;
    }
    if (!current) continue;
    if (line.trim() === '@@ports') section = 'ports';
    else if (line.trim() === '@@logs') section = 'logs';
    else if (line.trim() === '@@stuck') section = 'stuck';
    else if (line.trim() === '@@db') section = 'db';
    else if (line.trim() === '@@cls') section = 'cls';
    else if (line.trim() === '@@entry') section = 'entry';
    else if (line.trim() === '@@level') section = 'level';
    else if (line.trim() === '@@owners') section = 'owners';
    else if (section === 'inspect' && !current.inspect && line.trim()) current.inspect = line.trim();
    else if (section === 'ports' && line.trim()) current.ports.push(line.trim());
    else if (section === 'logs' && line.trim()) current.logs.push(line.trimEnd());
    else if (section === 'stuck' && line.trim()) current.stuck.push(line.trimEnd());
    else if (section === 'db' && line.trim()) current.db.push(line.trimEnd());
    else if (section === 'cls' && line.trim()) current.cls.push(line.trimEnd());
    else if (section === 'entry' && line.trim()) current.entry.push(line.trimEnd());
    else if (section === 'level' && line.trim()) current.level.push(line.trim());
    else if (section === 'owners' && line.trim()) current.owners.push(line.trim());
  }
  return INFR_ROLES.map((role) => {
    const container = `${role}-${name}`;
    const b = blocks.get(container);
    if (!b || !b.inspect || b.inspect === 'MISSING') return { role, container, exists: false, ports: [], logTail: [] };
    const [state, health, restarts, startedAt, image, exitCode, oomKilled, finishedAt, ...errorParts] = b.inspect.split('|');
    // State.Error vai por último e pode ter `|`; o que sobra depois do 8º campo é todo dele
    const stateError = errorParts.join('|').trim();
    const exit = exitCode?.trim() ? Number(exitCode) : NaN;
    return {
      role,
      container,
      exists: true,
      state: state || undefined,
      health: health || undefined,
      restarts: Number.isFinite(Number(restarts)) ? Number(restarts) : undefined,
      startedAt: startedAt || undefined,
      image: image || undefined,
      ...(Number.isFinite(exit) ? { exitCode: exit } : {}),
      ...(oomKilled?.trim() ? { oomKilled: oomKilled.trim() === 'true' } : {}),
      // 0001-01-01… é o que o Docker devolve para um container que nunca parou
      ...(finishedAt && !finishedAt.startsWith('0001-') ? { finishedAt } : {}),
      ...(stateError ? { stateError } : {}),
      ...(b.entry.length ? { entryLines: b.entry.slice(-20) } : {}),
      ...(parseLogLevel(b.level) ? { logLevel: parseLogLevel(b.level) } : {}),
      ...(b.owners.length ? { portOwners: b.owners.slice(0, 5) } : {}),
      ports: b.ports,
      logTail: b.logs.slice(-30),
      ...(b.stuck.length ? { stuck: b.stuck.slice(-40) } : {}),
      ...(b.db.length ? { dbErrors: b.db.slice(0, 6) } : {}),
      ...(b.cls.length ? { classErrors: b.cls.slice(0, 12) } : {})
    };
  });
}

/** Motivo conhecido de falha nas últimas linhas do log (o WSH recusando a versão do WTA, por exemplo). */
function knownFailure(c: InfrContainerCheck): string | undefined {
  const text = c.logTail.join('\n');
  const version = /Vers[aã]o exigida[^\n]*/i.exec(text);
  if (version) return version[0].trim();
  const ora = /ORA-\d{5}[^\n]*/.exec(text);
  if (ora) return ora[0].trim();
  return undefined;
}

/** Nomes dos bundles que estouraram o tempo de inicialização (Spring DM/blueprint) na subida atual do WTA. */
export function stuckBundles(c: InfrContainerCheck): string[] {
  const names = new Set<string>();
  // O docker logs devolve o log desde a criação do container, com todas as subidas. Só vale a subida atual: linhas com a
  // hora (docker logs --timestamps) de antes do StartedAt são de um start anterior. Sem StartedAt, vale tudo.
  const since = c.startedAt ? Date.parse(c.startedAt) : NaN;
  for (const line of c.stuck ?? []) {
    if (Number.isFinite(since)) {
      const at = Date.parse(/^(\S+)\s/.exec(line)?.[1] ?? '');
      if (!Number.isFinite(at) || at < since) continue;
    }
    const m = /Application context initialization for '([^']+)' has timed out/.exec(line);
    if (m) names.add(m[1]);
  }
  return [...names];
}

/** Resumo: no ar (os três rodando e o WTA respondendo), subindo, falhou ou não existe. */
export function summarizeEnvCheck(containers: InfrContainerCheck[], wtaHttp?: InfrEnvCheck['wtaHttp'], buildLog?: BuildLogReport, wtaLogin?: InfrHttpProbe): NonNullable<InfrEnvCheck['summary']> {
  const present = containers.filter((c) => c.exists);
  if (present.length === 0 && buildLog?.failure) {
    const c = buildLog.cause;
    if (c) {
      const total = c.failures ?? (c.symptoms > 1 ? c.symptoms : undefined);
      const parts = [
        `${c.headline.charAt(0).toUpperCase()}${c.headline.slice(1)}${c.causedBy[0] ? `, porque ${c.causedBy[0]}` : ''}.`,
        total && total > 1 ? `${total} falhas no log, mas só a primeira é a causa: as outras são consequência dela.` : '',
        c.hint ?? '',
        c.others?.length ? `Outro problema no log: ${c.others.join('; ')}.` : '',
        buildLog.stage ? `Etapa: ${buildLog.stage}.` : ''
      ].filter(Boolean);
      return { status: 'fail', title: 'O build falhou antes de criar os containers', detail: parts.join(' ') };
    }
    return {
      status: 'fail',
      title: 'O build falhou antes de criar os containers',
      detail: `${buildLog.failure}${buildLog.stage ? ` (etapa: ${buildLog.stage})` : ''}. O fim do log está abaixo.`
    };
  }
  if (present.length === 0) {
    return { status: 'missing', title: 'Nenhum container deste ambiente', detail: 'Ainda não foram criados os containers, ou o nome está diferente.' };
  }
  const broken = present.filter((c) => c.state === 'exited' || c.state === 'dead' || c.health === 'unhealthy' || (c.restarts ?? 0) >= 3);
  if (broken.length) {
    const why = broken.map((c) => `${INFR_ROLE_LABEL[c.role]}: ${knownFailure(c) || (c.state === 'running' ? `${c.health ?? ''} ${c.restarts ? `(${c.restarts} reinícios)` : ''}`.trim() : c.state)}`);
    return { status: 'fail', title: `Falhou: ${broken.map((c) => INFR_ROLE_LABEL[c.role]).join(', ')}`, detail: `${why.join('; ')}. Veja o log de cada um abaixo.` };
  }
  // Sem WSH e sem criação em andamento (nenhum log da criação deste ambiente): o WSH é opcional, não é "ainda não criado"
  // (ou a criação deste ambiente foi sem --wsh-jar, ou já chegou ao "Pronto")
  const wshOptional = !containers.find((c) => c.role === 'wsh')?.exists && (!buildLog?.exists || !!buildLog.noWsh || !!buildLog.done);
  const need = wshOptional ? containers.filter((c) => c.role !== 'wsh') : containers;
  const missing = need.filter((c) => !c.exists);
  // O script da criação parou no meio (ex.: "[ERRO] Flag desconhecida: --version") depois de criar só parte do ambiente:
  // sem isto a tela diria "Subindo" para sempre. Só vale o marcador do próprio script; o log da criação anterior é apagado
  // antes de cada criação, então a falha é da execução atual.
  if (missing.length > 0 && buildLog?.failure && /^\[ERRO\]/i.test(buildLog.failure)) {
    return {
      status: 'fail',
      title: 'A criação parou antes de terminar',
      detail:
        `Criado: ${present.map((c) => INFR_ROLE_LABEL[c.role]).join(', ')}. Falta: ${missing.map((c) => INFR_ROLE_LABEL[c.role]).join(', ')}. ` +
        `O script parou com "${buildLog.failure}"${buildLog.stage ? ` (etapa: ${buildLog.stage})` : ''}. O fim do log está abaixo.`
    };
  }
  const running = present.filter((c) => c.state === 'running' && c.health !== 'starting');
  // Karaf travado: o log tem bundles que estouraram o tempo esperando serviços que não aparecem. Não é "subindo": o WTA
  // pode até responder na raiz, mas o login não sobe
  const wtaC = containers.find((c) => c.role === 'wta');
  // Impasse comprovado vem antes de tudo: explica os bundles travados e não se desfaz sozinho
  if (wtaC?.exists && wtaC.state === 'running' && wtaC.deadlock)
    return { status: 'fail', title: 'O WTA travou na subida', detail: `${describeDeadlock(wtaC.deadlock)} Reinicie o WTA; isso depende do momento da subida, então pode ser preciso mais de uma vez.` };
  // Com o login respondendo o WTA está de pé: módulo atrasado é aviso da conferência, não falha do ambiente
  const stuck = wtaC?.exists && wtaC.state === 'running' && !wtaLoginAnswered(wtaLogin?.status) ? stuckBundles(wtaC) : [];
  if (stuck.length > 0) {
    const bundles = `${stuck.length > 1 ? `${stuck.length} bundles estouraram` : '1 bundle estourou'} o tempo de inicialização esperando outros serviços: ${stuck.slice(0, 4).join(', ')}${stuck.length > 4 ? ` e mais ${stuck.length - 4}` : ''}.`;
    // Com erro do Oracle na subida a causa é o banco, não os bundles
    const db = wtaC && oracleBootFailure(wtaC);
    if (db) return { status: 'fail', title: db.title, detail: `Na subida do WTA o banco respondeu "${db.line}". ${db.next} Como consequência, ${bundles}` };
    const cls = wtaC && classFailure(wtaC);
    return {
      status: 'fail',
      title: 'O WTA não termina de subir',
      detail:
        `${bundles} ` +
        'O Karaf fica travado e o login do WinThor não sobe, mesmo com o WTA respondendo na raiz. Veja o log do WTA abaixo; reiniciar o WTA (docker restart) às vezes destrava, porque dois módulos podem se travar um ao outro na subida; pode ser preciso mais de uma vez. Se repetir sempre com os mesmos bundles, falta uma feature ou serviço de que eles dependem.' +
        (cls ? ` ${cls.detail}` : '')
    };
  }
  const wtaOk = !!wtaHttp?.status && wtaHttp.status < 500;
  if (missing.length === 0 && running.length === need.length && wtaOk) {
    return {
      status: 'ok',
      title: 'Ambiente no ar',
      detail: `${wshOptional ? 'Banco e WTA rodando; este ambiente não tem WSH' : 'Banco, WTA e WSH rodando'}; o WTA respondeu HTTP ${wtaHttp!.status} em ${wtaHttp!.url}.`
    };
  }
  const waiting = [
    ...missing.map((c) => `${INFR_ROLE_LABEL[c.role]} ainda não criado`),
    ...present.filter((c) => !running.includes(c)).map((c) => `${INFR_ROLE_LABEL[c.role]} ${c.health === 'starting' ? 'iniciando' : c.state}`),
    ...(running.some((c) => c.role === 'wta') && !wtaOk ? [`WTA ainda não responde${wtaHttp?.error ? ` (${wtaHttp.error})` : ''}`] : [])
  ];
  return {
    status: 'starting',
    title: `Subindo: ${running.length} de ${need.length} no ar`,
    detail: `${waiting.join('; ')}. O WTA leva alguns minutos para subir o Karaf; o WSH espera o WTA.`
  };
}

/** Comando longo do script em várias linhas (uma opção por linha, com `\`), para ler sem cortar e colar no bash. */
export function multilineCommand(command: string): string {
  return command.replace(/ (--[a-z][a-z-]*)/g, ' \\\n  $1');
}

/** Segmento do `docker inspect -f` (Go template) que lê o estado do container e por que parou. State.Error vai por último: pode ter `|`. */
export const INSPECT_FORMAT =
  '{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{end}}|{{.RestartCount}}|{{.State.StartedAt}}|{{.Config.Image}}|{{.State.ExitCode}}|{{.State.OOMKilled}}|{{.State.FinishedAt}}|{{.State.Error}}';

/** Filtro do fim do log: um WTA em TRACE enche as últimas linhas de JSP e esconde o que importa. */
export const LOG_NOISE_FILTER = String.raw`grep -vE '\| (DEBUG|TRACE) +\|'`;

/** Parada do container em uma frase: código de saída, memória e hora. Vazio com o container rodando ou sem dados. */
export function describeStop(c: InfrContainerCheck): string | undefined {
  if (!c.exists || c.state === 'running' || c.state === 'restarting') return undefined;
  if (c.exitCode === undefined && !c.finishedAt && !c.stateError) return undefined;
  const parts: string[] = [];
  if (c.exitCode !== undefined) parts.push(`saiu com código ${c.exitCode}`);
  if (c.oomKilled) parts.push('morto por falta de memória (OOMKilled)');
  else if (c.exitCode === 137) parts.push('sem OOMKilled: parada com docker stop/kill');
  if (c.finishedAt) {
    const at = new Date(c.finishedAt);
    if (!Number.isNaN(at.getTime())) parts.push(`às ${at.toLocaleString('pt-BR')}`);
  }
  if (c.stateError) parts.push(`erro do Docker: ${c.stateError}`);
  return parts.join(', ');
}

/** Sessões bloqueadas e objetos bloqueados do Oracle do ambiente. Só leitura: consulta v$session e v$locked_object como sysdba, dentro do container. */
export function oracleLocksCommand(name: string): string {
  const sql = [
    'set pagesize 0 feedback off heading off linesize 200 trimout on',
    "select 'BLOQUEADA sid='||sid||' usuario='||username||' bloqueada_por='||blocking_session||' evento='||event from v\\$session where blocking_session is not null;",
    "select 'OBJETO BLOQUEADO '||o.object_name||' sessao='||l.session_id||' usuario='||l.oracle_username from v\\$locked_object l join dba_objects o on o.object_id=l.object_id;",
    "select 'Nenhuma sessao bloqueada' from dual where not exists (select 1 from v\\$session where blocking_session is not null);",
    'exit'
  ];
  const inside =
    'export ORACLE_HOME="${ORACLE_HOME:-/u01/app/oracle/product/11.2.0/xe}" ORACLE_SID="${ORACLE_SID:-XE}"; export PATH="$ORACLE_HOME/bin:$PATH"; ' +
    '{ [ "$ORACLE_SID" = FREE ] && echo "alter session set container = FREEPDB1;"; cat; } | sqlplus -S / as sysdba';
  return `printf '%s\\n' ${sql.map((l) => `"${l}"`).join(' ')} | docker exec -i -u oracle oracle-${name} bash -c '${inside}'`;
}

/**
 * Baixa log4j2.rootLogger.level para INFO: copia o arquivo do container (funciona parado), guarda um backup, troca o nível
 * com sed, copia de volta e liga o container. Altera o ambiente: só para copiar. Se o Karaf reclamar de permissão, o
 * `docker cp` gravou o arquivo com o dono do usuário da distro: ajustar o dono com docker exec -u root ... chown.
 */
export function fixLogLevelCommand(name: string): string {
  const tmp = `/tmp/pax-${name}.cfg`;
  return (
    `cfg=${WTA_LOG_CFG}; tmp=${tmp}; ` +
    `docker cp wta-${name}:$cfg $tmp && cp $tmp $tmp.bak && ` +
    'sed -i "s/^\\(log4j2.rootLogger.level *=\\).*/\\1 INFO/" $tmp && ' +
    `docker cp $tmp wta-${name}:$cfg && docker start wta-${name}`
  );
}
