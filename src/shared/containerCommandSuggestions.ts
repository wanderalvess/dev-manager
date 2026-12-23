/**
 * Comandos sugeridos no console do container (plano-tela-containers, C3; ADR 0005).
 * - leitura: roda com um clique; é o único risco que o servidor HTTP e o MCP podem executar, sempre por id.
 * - altera: muda o container; a tela pede confirmação.
 * - destrutivo: nunca executa pelo Hub; só aparece para copiar.
 *
 * Suposição (como as do ADR 0004): o WTA do INFR-Docker fica em `/opt/pcsist/produtos/winthor`, lido do
 * `entrypoint.sh`. Se o INFR-Docker mudar a pasta, muda só a constante abaixo.
 */
/** Resultado do console (`docker exec`), igual no Electron e no servidor. */
export interface DockerExecResult {
  success: boolean;
  output: string;
  exitCode: number | null;
  truncated: boolean;
  timedOut: boolean;
  cancelled: boolean;
  error?: string;
}

export const WTA_HOME = '/opt/pcsist/produtos/winthor';
/** Pasta do WSH no INFR-Docker (`wsh-winthor/Dockerfile`: WORKDIR, e `entrypoint.sh` grava os .properties aqui). */
export const WSH_HOME = '/opt/winthor-integracao-core';

export type CommandRisk = 'read' | 'change' | 'destructive';
export type CommandKind = 'all' | 'oracle' | 'wta' | 'wsh';

export interface ContainerCommandSuggestion {
  id: string;
  title: string;
  description: string;
  command: string;
  risk: CommandRisk;
  kind: CommandKind;
  /** A saída pode trazer senha: a tela mostra e copia só a versão mascarada. */
  maskOutput?: boolean;
}

/**
 * `/ as sysdba` só funciona como `oracle`. A imagem do INFR-Docker termina com `USER root` (os scripts dele usam
 * `su -p oracle -c`, ver `01_env_check.sh`); já a imagem Oracle Free que o Hub também usa entra como `oracle` e nem
 * tem `su`. A função `ora` cobre os dois: roda direto se já é `oracle`, senão faz `su -p oracle`. `$ORACLE_HOME` vem
 * do ENV da imagem base. O stdin (heredoc do sqlplus) passa pela função.
 */
const ORA_FN = 'ora() { if [ "$(id -un)" = oracle ]; then sh -c "$1"; else su -p oracle -c "$1"; fi; }';
const asOracle = (cmd: string) => `${ORA_FN}; ora "$ORACLE_HOME/bin/${cmd}"`;
/** `ps` falta em várias imagens (ex.: Oracle Free e a do WSH); o plano B lê /proc. */
const PROCS_FALLBACK =
  "for p in /proc/[0-9]*; do c=$(tr '\\0' ' ' 2>/dev/null < $p/cmdline); [ -n \"$c\" ] && echo \"${p#/proc/} $c\" | cut -c1-200; done; true";
const sqlplus = (sql: string) => `${asOracle('sqlplus -s / as sysdba')} <<'SQL'\nset lines 200 pages 100\n${sql}\nexit\nSQL`;
const karaf = (cmd: string) => `JAVA_HOME=/opt/pcsist/produtos/winthor-jdk ${WTA_HOME}/bin/client "${cmd}"`;

export const CONTAINER_COMMAND_SUGGESTIONS: ContainerCommandSuggestion[] = [
  { id: 'ps', title: 'Processos', description: 'Processos em execução e uso de CPU/memória.', command: `ps aux 2>/dev/null || { ${PROCS_FALLBACK}; }`, risk: 'read', kind: 'all' },
  { id: 'df', title: 'Espaço em disco', description: 'Uso dos sistemas de arquivos do container.', command: 'df -h', risk: 'read', kind: 'all' },
  { id: 'os', title: 'Sistema', description: 'Distribuição e versão do Linux da imagem.', command: 'cat /etc/os-release', risk: 'read', kind: 'all' },
  {
    id: 'env',
    title: 'Variáveis de ambiente',
    description: 'Variáveis do container (senhas e tokens aparecem mascarados).',
    command: 'env | sort',
    risk: 'read',
    kind: 'all',
    maskOutput: true
  },
  {
    id: 'wta-bundles',
    title: 'Bundles do Karaf',
    description: 'Lista os bundles e o estado de cada um (procure Failure/GracePeriod).',
    command: karaf('list'),
    risk: 'read',
    kind: 'wta'
  },
  {
    id: 'wta-failures',
    title: 'Falhas no Karaf',
    description: 'Só os bundles que não ficaram Active.',
    command: `${karaf('list')} | grep -Ev '\\| Active +\\|' || echo 'Todos os bundles estão Active.'`,
    risk: 'read',
    kind: 'wta'
  },
  { id: 'wta-log-level', title: 'Nível de log', description: 'Nível atual do rootLogger no Karaf.', command: karaf('log:get'), risk: 'read', kind: 'wta' },
  {
    id: 'wta-log-files',
    title: 'Arquivos de log',
    description: 'Arquivos em data/log (em TRACE eles giram várias vezes por segundo).',
    command: `ls -la ${WTA_HOME}/data/log`,
    risk: 'read',
    kind: 'wta'
  },
  {
    id: 'wta-log-cfg',
    title: 'Configuração do log',
    description: 'Linha do rootLogger no pax-logging.',
    command: `grep -n rootLogger ${WTA_HOME}/etc/org.ops4j.pax.logging.cfg`,
    risk: 'read',
    kind: 'wta'
  },
  {
    id: 'wta-log-info',
    title: 'Baixar o log para INFO',
    description: 'Troca o nível do rootLogger para INFO até o próximo boot (o arquivo .cfg não muda).',
    command: karaf('log:set INFO'),
    risk: 'change',
    kind: 'wta'
  },
  {
    id: 'wsh-processes',
    title: 'Java e redirecionadores',
    description: 'O Java do WSH e os dois socat que levam localhost:WTA_PORT e :8099 ao WTA. Sem eles o WSH não alcança o WTA.',
    command:
      "for p in /proc/[0-9]*; do c=$(tr '\\0' ' ' 2>/dev/null < $p/cmdline); case \"$c\" in *socat*|*WinthorSmartHubeApplication*) echo \"${p#/proc/}: $c\" | cut -c1-200;; esac; done",
    risk: 'read',
    kind: 'wsh'
  },
  {
    id: 'wsh-wta-reach',
    title: 'Endereço do WTA',
    description: 'WTA_HOST e portas que o container recebeu e se o nome resolve no DNS do Docker.',
    command: 'echo "WTA_HOST=$WTA_HOST WTA_PORT=$WTA_PORT WTA_LEGACY_PORT=${WTA_LEGACY_PORT:-8099}"; getent hosts "$WTA_HOST" || echo "o nome $WTA_HOST não resolve"',
    risk: 'read',
    kind: 'wsh'
  },
  {
    id: 'wsh-files',
    title: 'Arquivos do WSH',
    description: 'Jar, Winthor.ini, dbConfig e app.properties gerados no boot, e a pasta de logs.',
    command: `ls -la ${WSH_HOME} ${WSH_HOME}/logs`,
    risk: 'read',
    kind: 'wsh'
  },
  {
    id: 'wsh-jar',
    title: 'Versão do jar',
    description: 'Manifesto do jar que está montado (título e versão da aplicação).',
    command: `unzip -p ${WSH_HOME}/winthor-integracao-core.jar META-INF/MANIFEST.MF | grep -iE 'title|version|start-class'`,
    risk: 'read',
    kind: 'wsh'
  },
  {
    id: 'wsh-db-config',
    title: 'Configuração do banco',
    description: 'dbConfig.properties: URL, usuário e porta do servidor (a senha aparece mascarada).',
    command: `cat ${WSH_HOME}/dbConfig.properties`,
    risk: 'read',
    kind: 'wsh',
    maskOutput: true
  },
  { id: 'oracle-listener', title: 'Listener', description: 'Estado do listener do Oracle.', command: asOracle('lsnrctl status'), risk: 'read', kind: 'oracle' },
  {
    id: 'oracle-sessions',
    title: 'Sessões',
    description: 'Sessões por usuário e estado (somente leitura).',
    command: sqlplus('select username, status, count(*) qtd from v$session where username is not null group by username, status order by 3 desc;'),
    risk: 'read',
    kind: 'oracle'
  },
  {
    id: 'oracle-locks',
    title: 'Locks',
    description: 'Objetos travados e a sessão que travou (somente leitura).',
    command: sqlplus(
      'select o.owner, o.object_name, s.sid, s.username, s.status from v$locked_object l join dba_objects o on o.object_id = l.object_id join v$session s on s.sid = l.session_id;'
    ),
    risk: 'read',
    kind: 'oracle'
  }
];

/** Sugestões para os papéis do container, gerais primeiro. */
export function suggestionsFor(kinds: { isOracle: boolean; isWta: boolean; isWsh: boolean }): ContainerCommandSuggestion[] {
  return CONTAINER_COMMAND_SUGGESTIONS.filter(
    (s) =>
      s.kind === 'all' ||
      (s.kind === 'oracle' && kinds.isOracle) ||
      (s.kind === 'wta' && kinds.isWta) ||
      (s.kind === 'wsh' && kinds.isWsh)
  );
}

/** Para servidor e MCP: só comandos de leitura, por id. */
export function readOnlySuggestionById(id: string): ContainerCommandSuggestion | undefined {
  return CONTAINER_COMMAND_SUGGESTIONS.find((s) => s.id === id && s.risk === 'read');
}

export const RISK_LABEL: Record<CommandRisk, string> = {
  read: 'Leitura',
  change: 'Altera o container',
  destructive: 'Destrutivo (só copiar)'
};
