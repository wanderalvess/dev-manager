/**
 * Instalação do WTA (WinThor Anywhere) no Windows a partir do Hub (decisão 0006). O instalador oficial é um IzPack;
 * aqui ficam as respostas que ele pede, a conferência delas e o arquivo de respostas da instalação automática.
 * Lógica pura: quem baixa, extrai e executa é o LocalWtaInstallService.
 */

/** Instalador oficial para Windows, no mesmo bucket público do WSH (sempre a versão mais recente). */
export const WTA_INSTALLER_URL = 'https://storage.googleapis.com/artefatos-winthor/WTA-WinThorAnywhere/windows/winthor-setup.zip';
export const WTA_INSTALLER_EXE = 'winthor-setup.exe';
export const WTA_INSTALLER_JAR = 'winthor-setup-full.jar';
/** Pasta que o instalador sugere; só é usada como valor inicial do formulário. */
export const WTA_DEFAULT_INSTALL_PATH = 'C:\\pcsist\\produtos\\winthor';

export interface LocalWtaAnswers {
  /** true: conexão pelo alias do tnsnames.ora; false: host, porta e SID */
  useTns: boolean;
  tnsnamesPath: string;
  alias: string;
  dbHost: string;
  dbPort: string;
  dbSid: string;
  dbUser: string;
  /** Digitada na hora; vazia quando a senha vem de uma conexão salva (connectionId) */
  dbPassword: string;
  /** Conexão Oracle das Configurações de onde vêm os dados do banco e a senha salva */
  connectionId?: string;
  loja: string;
  empresa: string;
  httpPort: string;
  sshPort: string;
  rmiPort: string;
  brokerPort: string;
  /** IP ou nome pelo qual os clientes acham o WTA (vira `wtahost`); vazio = o Hub escolhe o IP da rede */
  serverHost: string;
  installPath: string;
}

export const WTA_DEFAULT_ANSWERS: LocalWtaAnswers = {
  useTns: true,
  tnsnamesPath: '',
  alias: '',
  dbHost: 'localhost',
  dbPort: '1521',
  dbSid: '',
  dbUser: '',
  dbPassword: '',
  loja: '',
  empresa: '',
  // 8889 é a porta que o resto do Hub assume para o WTA (wtaUrl, rotina 801, health check)
  httpPort: '8889',
  sshPort: '8101',
  rmiPort: '1099',
  brokerPort: '61616',
  serverHost: '',
  installPath: WTA_DEFAULT_INSTALL_PATH
};

/** O que o Hub lembra entre uma vez e outra (Configurações): tudo menos a senha. */
export type LocalWtaSavedAnswers = Omit<LocalWtaAnswers, 'dbPassword'>;

export function savedWtaAnswers(a: LocalWtaAnswers): LocalWtaSavedAnswers {
  const rest: Partial<LocalWtaAnswers> = { ...a };
  delete rest.dbPassword;
  return rest as LocalWtaSavedAnswers;
}

/** Conexão Oracle salva nas Configurações, só com o que o formulário precisa. */
export interface WtaOracleConnection {
  id: string;
  name: string;
  host: string;
  port: number;
  database: string;
  user: string;
  tnsAlias?: string;
  hasPassword?: boolean;
}

/** Preenche o banco a partir de uma conexão salva: pelo alias quando ela veio do tnsnames.ora e há arquivo, senão por endereço. */
export function answersFromConnection(a: LocalWtaAnswers, conn: WtaOracleConnection): LocalWtaAnswers {
  const useTns = Boolean(conn.tnsAlias && a.tnsnamesPath.trim());
  return {
    ...a,
    connectionId: conn.hasPassword ? conn.id : undefined,
    dbPassword: '',
    useTns,
    alias: useTns ? (conn.tnsAlias ?? '') : a.alias,
    dbHost: conn.host || a.dbHost,
    dbPort: conn.port ? String(conn.port) : a.dbPort,
    dbSid: conn.database || a.dbSid,
    dbUser: conn.user
  };
}

const PORT_FIELDS = [
  ['httpPort', 'HTTP'],
  ['sshPort', 'SSH'],
  ['rmiPort', 'RMI'],
  ['brokerPort', 'do mensageiro']
] as const;

const validPort = (value: string) => /^\d{1,5}$/.test(value.trim()) && Number(value) >= 1 && Number(value) <= 65535;

/** Portas que o WTA vai ocupar, na ordem do formulário. */
export function wtaAnswerPorts(a: LocalWtaAnswers): number[] {
  return PORT_FIELDS.map(([key]) => Number(a[key])).filter((n) => Number.isInteger(n) && n > 0);
}

export type WtaDbMode = 'serviceName' | 'sid';

export interface WtaDbEndpoint {
  host: string;
  port: number;
  /** SERVICE_NAME ou SID do banco (para o Hub abrir uma conexão) */
  service?: string;
  /** Como o alias do tnsnames nomeia o banco; ausente no campo digitado, que aceita os dois */
  mode?: WtaDbMode;
}

/**
 * O banco do WinThor guarda o endereço do WTA em PCPARAMFILIAL (IPMOBILE e URL_MENSAGEIRO) e o instalador deixa lá o
 * texto literal `$serverhost`. O WTA confere IPMOBILE com os IPs da máquina e se desliga sozinho se não bater.
 */
export const WTA_SERVERHOST_UPDATES: readonly { sql: string; binds: (host: string) => Record<string, string> }[] = [
  {
    sql: "UPDATE PCPARAMFILIAL SET VALOR = :host WHERE NOME = 'IPMOBILE' AND VALOR LIKE '%$serverhost%'",
    binds: (host) => ({ host })
  },
  {
    sql: "UPDATE PCPARAMFILIAL SET VALOR = REPLACE(VALOR, '$serverhost', :host) WHERE NOME = 'URL_MENSAGEIRO' AND VALOR LIKE '%$serverhost%'",
    binds: (host) => ({ host })
  }
];

/**
 * Onde o banco escolhido responde: host e porta digitados ou, com TNS, o bloco do alias no tnsnames.ora.
 * Sem o texto do tnsnames (ou sem o alias nele) devolve undefined.
 */
export function resolveDbEndpoint(a: LocalWtaAnswers, tnsText?: string): WtaDbEndpoint | undefined {
  if (!a.useTns) {
    const port = Number(a.dbPort);
    return a.dbHost.trim() && Number.isInteger(port) && port > 0 ? { host: a.dbHost.trim(), port, service: a.dbSid.trim() || undefined } : undefined;
  }
  const alias = a.alias.trim();
  if (!tnsText || !alias) return undefined;
  const start = tnsText.search(new RegExp(`^\\s*${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\.[\\w.]+)?\\s*=`, 'im'));
  if (start < 0) return undefined;
  const rest = tnsText.slice(start).replace(/^\s+/, '');
  const afterFirstLine = rest.indexOf('\n') + 1;
  const next = afterFirstLine > 0 ? rest.slice(afterFirstLine).search(/^[A-Za-z_][\w.]*\s*=/m) : -1;
  const block = next < 0 ? rest : rest.slice(0, afterFirstLine + next);
  const host = /HOST\s*=\s*([^\s)]+)/i.exec(block)?.[1];
  const port = Number(/PORT\s*=\s*(\d+)/i.exec(block)?.[1]);
  const named = /\b(SERVICE_NAME|SID)\s*=\s*([^\s)]+)/i.exec(block);
  if (!host || !port) return undefined;
  return named ? { host, port, service: named[2], mode: named[1].toUpperCase() === 'SID' ? 'sid' : 'serviceName' } : { host, port };
}

/** O que falta ou está errado nas respostas (lista vazia = pode instalar). */
export function validateWtaAnswers(a: LocalWtaAnswers): string[] {
  const errors: string[] = [];
  const blank = (v: string) => !v.trim();
  if (a.useTns) {
    if (blank(a.tnsnamesPath)) errors.push('Informe o arquivo tnsnames.ora.');
    if (blank(a.alias)) errors.push('Escolha o alias do banco.');
  } else {
    if (blank(a.dbHost)) errors.push('Informe o endereço do banco.');
    if (!validPort(a.dbPort)) errors.push('A porta do banco precisa ser um número entre 1 e 65535.');
    if (blank(a.dbSid)) errors.push('Informe o SID ou nome do serviço do banco.');
  }
  if (blank(a.dbUser)) errors.push('Informe o usuário do banco.');
  if (!a.dbPassword && !a.connectionId) errors.push('Informe a senha do banco.');
  if (blank(a.loja)) errors.push('Informe a loja (a mesma do login do WinThor).');
  if (blank(a.empresa)) errors.push('Informe a empresa (a mesma do login do WinThor).');
  for (const [key, label] of PORT_FIELDS) {
    if (!validPort(a[key])) errors.push(`A porta ${label} precisa ser um número entre 1 e 65535.`);
  }
  const ports = wtaAnswerPorts(a);
  if (new Set(ports).size !== ports.length) errors.push('As portas do WTA não podem se repetir.');
  const host = (a.serverHost ?? '').trim();
  if (host && !/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(host)) errors.push('O endereço do servidor precisa ser um IP ou um nome, sem espaços nem símbolos.');
  if (!/^[A-Za-z]:\\[^<>"|?*]+$/.test(a.installPath.trim())) errors.push('A pasta de instalação precisa ser um caminho do Windows, como C:\\pcsist\\produtos\\winthor.');
  return errors;
}

const xml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\r\n]/g, ' ');
const entry = (key: string, value: string) => `    <entry key="${key}" value="${xml(value)}"/>`;
const USER_INPUT = 'com.izforge.izpack.panels.userinput.UserInputPanel';

/**
 * Arquivo de respostas (registro de instalação automática do IzPack 5) para o instalador do WTA: os mesmos painéis,
 * na mesma ordem, com os valores que a pessoa informou. A chave dos tokens é gerada por quem chama, porque no modo
 * automático não há garantia de que o instalador a gere. Contém a senha do banco: grave em arquivo temporário e apague.
 */
export function buildWtaAutoInstallXml(a: LocalWtaAnswers, jwtKey: string, parts: { installJdk?: boolean; installArtemis?: boolean } = {}): string {
  const database = a.useTns
    ? [entry('isTNS', 'true'), entry('tnsnames', a.tnsnamesPath.trim()), entry('sid', a.alias.trim())]
    : [entry('isTNS', 'false'), entry('hostname', a.dbHost.trim()), entry('port', a.dbPort.trim()), entry('sid', a.dbSid.trim())];
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    '<AutomatedInstallation langpack="prt">',
    '  <com.izforge.izpack.panels.htmlhello.HTMLHelloPanel id="hello.panel"/>',
    '  <com.izforge.izpack.panels.htmlinfo.HTMLInfoPanel id="system.panel"/>',
    `  <${USER_INPUT} id="database.panel">`,
    ...database,
    entry('dbusername', a.dbUser.trim()),
    entry('dbpassword', a.dbPassword),
    entry('loja', a.loja.trim().toUpperCase()),
    entry('empresa', a.empresa.trim().toUpperCase()),
    `  </${USER_INPUT}>`,
    `  <${USER_INPUT} id="account.panel">`,
    entry('account.skip', 'true'),
    `  </${USER_INPUT}>`,
    `  <${USER_INPUT} id="server.panel">`,
    entry('hostserver.use', 'false'),
    // Sem isto o instalador deixa `wtahost=$serverhost` literal. O texto literal também fica em PCPARAMFILIAL (veja
    // WTA_SERVERHOST_UPDATES), onde o WTA o confere e se desliga se não for um IP da máquina; `localhost` é aceito.
    entry('serverhost', (a.serverHost ?? '').trim() || 'localhost'),
    entry('http', a.httpPort.trim()),
    entry('ssh', a.sshPort.trim()),
    entry('rmi', a.rmiPort.trim()),
    entry('brokerport', a.brokerPort.trim()),
    entry('jwtKey', jwtKey),
    entry('useProxy', 'false'),
    // Os pacotes WinThor, ActiveMQ ARTEMIS e Windows JDK só entram quando estas variáveis são "true". Com telas, quem as
    // define são os validadores da tela de sistema (ExistingWtaInstallValidator, ExistingArtemisValidator e
    // ExistingJdkValidator); no modo automático eles não rodam e só o desinstalador era copiado (teste de 2026-12-10).
    // O WTA sempre entra (o Hub só instala em máquina sem WTA). O JDK e o Artemis ficam fora quando já existem lado a
    // lado: o JDK `winthor-jdk` é compartilhado com o WSH e o ASD, que o mantêm aberto, e o instalador falha ao
    // sobrescrevê-lo ("arquivo em uso", awt.dll).
    entry('wta.install', 'true'),
    entry('artemis.install', String(parts.installArtemis ?? true)),
    entry('jdk.install', String(parts.installJdk ?? true)),
    `  </${USER_INPUT}>`,
    '  <com.izforge.izpack.panels.defaulttarget.DefaultTargetPanel id="DefaultTargetPanel_6">',
    `    <installpath>${xml(a.installPath.trim())}</installpath>`,
    '  </com.izforge.izpack.panels.defaulttarget.DefaultTargetPanel>',
    '  <com.izforge.izpack.panels.packs.PacksPanel id="packs.panel">',
    '    <pack index="0" name="WinThor" selected="true"/>',
    '    <pack index="1" name="WinThor Uninstaller" selected="true"/>',
    '    <pack index="2" name="ActiveMQ ARTEMIS" selected="true"/>',
    '    <pack index="3" name="Windows JDK" selected="true"/>',
    '  </com.izforge.izpack.panels.packs.PacksPanel>',
    '  <com.izforge.izpack.panels.summary.SummaryPanel id="summary.panel"/>',
    '  <com.izforge.izpack.panels.install.InstallPanel id="install.panel"/>',
    '  <com.izforge.izpack.panels.process.ProcessPanel id="job.configuration"/>',
    '  <br.com.pcsist.winthor.installer.components.panels.WTAFinalPanel id="finish.panel"/>',
    '</AutomatedInstallation>',
    ''
  ].join('\n');
}

export interface WtaGuidedRow {
  panel: string;
  label: string;
  value: string;
}

/** O que digitar em cada tela do instalador, para o modo "abrir o instalador" (a senha não aparece). */
export function wtaGuidedRows(a: LocalWtaAnswers): WtaGuidedRow[] {
  const db = 'Banco de dados';
  const server = 'Servidor';
  const rows: WtaGuidedRow[] = a.useTns
    ? [
        { panel: db, label: 'Usar TNS', value: 'marcado' },
        { panel: db, label: 'Arquivo tnsnames', value: a.tnsnamesPath.trim() },
        { panel: db, label: 'Alias', value: a.alias.trim() }
      ]
    : [
        { panel: db, label: 'Endereço do banco', value: a.dbHost.trim() },
        { panel: db, label: 'Porta', value: a.dbPort.trim() },
        { panel: db, label: 'SID/Nome do Serviço', value: a.dbSid.trim() }
      ];
  rows.push(
    { panel: db, label: 'Usuário do Banco', value: a.dbUser.trim() },
    { panel: db, label: 'Senha do Banco', value: '(a que você informou)' },
    { panel: db, label: 'Loja', value: a.loja.trim().toUpperCase() },
    { panel: db, label: 'Empresa', value: a.empresa.trim().toUpperCase() },
    { panel: 'Administrador', label: 'Não desejo informar um usuário do sistema', value: 'marcado' },
    { panel: server, label: 'Porta HTTP', value: a.httpPort.trim() },
    { panel: server, label: 'Porta SSH', value: a.sshPort.trim() },
    { panel: server, label: 'Porta RMI', value: a.rmiPort.trim() },
    { panel: server, label: 'Porta Mensageiro', value: a.brokerPort.trim() },
    { panel: server, label: 'IP ou nome do servidor', value: (a.serverHost ?? '').trim() },
    { panel: 'Pasta', label: 'Caminho de instalação', value: a.installPath.trim() }
  );
  return rows.filter((r) => r.value);
}

/** Tira a senha de um texto (saída do instalador) antes de mostrar ou guardar. */
export function scrubSecret(text: string, secret: string): string {
  return secret ? text.split(secret).join('********') : text;
}

export interface LocalWtaProgress {
  message: string;
  percent?: number;
}

export interface LocalWtaInspectResult {
  success: boolean;
  /** Já existe o serviço WinThor ou a pasta da instalação */
  installed?: boolean;
  root?: string;
  isAdmin?: boolean;
  /** Caminho do tnsnames.ora das Configurações, se existir */
  tnsnamesPath?: string;
  error?: string;
}

export interface LocalWtaPortsResult {
  success: boolean;
  /** Portas das respostas que já estão em uso neste computador */
  busy: number[];
  error?: string;
}

export interface LocalWtaInstallResult {
  success: boolean;
  /** Instalação automática: código de saída do instalador */
  exitCode?: number;
  /** O serviço WinThor apareceu depois da instalação */
  serviceFound?: boolean;
  /** A API de login do WTA respondeu depois de instalar (false: o WTA travou na subida mesmo com reinícios) */
  apiReady?: boolean;
  /** O banco não respondia quando a API foi esperada: reiniciar o WTA não adianta até ele voltar */
  dbDown?: boolean;
  /** Não deu para trocar o `$serverhost` no banco (o WTA pode se desligar sozinho): o motivo e o que fazer */
  hostFixError?: string;
  logTail?: string;
  /** Modo guiado: instalador baixado */
  file?: string;
  opened?: boolean;
  error?: string;
}
