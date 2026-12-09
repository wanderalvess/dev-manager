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

const sqlplus = (sql: string) => `sqlplus -s / as sysdba <<'SQL'\nset lines 200 pages 100\n${sql}\nexit\nSQL`;
const karaf = (cmd: string) => `${WTA_HOME}/bin/client "${cmd}"`;

export const CONTAINER_COMMAND_SUGGESTIONS: ContainerCommandSuggestion[] = [
  { id: 'ps', title: 'Processos', description: 'Processos em execução e uso de CPU/memória.', command: 'ps aux', risk: 'read', kind: 'all' },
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
  { id: 'oracle-listener', title: 'Listener', description: 'Estado do listener do Oracle.', command: 'lsnrctl status', risk: 'read', kind: 'oracle' },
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
