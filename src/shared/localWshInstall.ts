/**
 * Instalação do WSH (winthor-integracao-core) no Windows sem telas, a partir do Hub (decisão 0006). O instalador
 * oficial é um IzPack 5.1; aqui ficam as respostas que ele pede, a conferência delas e os dois arquivos que ele lê
 * no modo automático. Lógica pura: quem baixa, extrai e executa é o LocalWshInstallService.
 */
import type { WtaOracleConnection } from './localWtaInstall';

/** Pasta que o instalador sugere; só é usada como valor inicial do formulário. */
export const WSH_DEFAULT_INSTALL_PATH = 'C:\\pcsist\\produtos\\winthor-integracao-core';
/** Opção "Realizar instalação completa" do instalador (as outras são trocar senha e atualizar). */
export const WSH_INSTALL_GROUP = '1completa';

export interface LocalWshAnswers {
  version: string;
  dbHost: string;
  dbPort: string;
  dbSid: string;
  dbUser: string;
  /** Digitada na hora; vazia quando a senha vem de uma conexão salva (connectionId) */
  dbPassword: string;
  connectionId?: string;
  wshPort: string;
  installPath: string;
}

export const WSH_DEFAULT_ANSWERS: LocalWshAnswers = { version: '', dbHost: 'localhost', dbPort: '1521', dbSid: '', dbUser: '', dbPassword: '', wshPort: '8090', installPath: WSH_DEFAULT_INSTALL_PATH };

/** O que o Hub lembra entre uma vez e outra (Configurações): tudo menos a senha e a versão. */
export type LocalWshSavedAnswers = Omit<LocalWshAnswers, 'dbPassword' | 'version'>;

export function savedWshAnswers(a: LocalWshAnswers): LocalWshSavedAnswers {
  const rest: Partial<LocalWshAnswers> = { ...a };
  delete rest.dbPassword;
  delete rest.version;
  return rest as LocalWshSavedAnswers;
}

/** Preenche o banco a partir de uma conexão Oracle salva (o instalador do WSH só aceita endereço, porta e SID/serviço). */
export function wshAnswersFromConnection(a: LocalWshAnswers, conn: WtaOracleConnection): LocalWshAnswers {
  return { ...a, connectionId: conn.hasPassword ? conn.id : undefined, dbPassword: '', dbHost: conn.host || a.dbHost, dbPort: conn.port ? String(conn.port) : a.dbPort, dbSid: conn.database || a.dbSid, dbUser: conn.user };
}

const validPort = (value: string) => /^\d{1,5}$/.test(value.trim()) && Number(value) >= 1 && Number(value) <= 65535;

/** O que falta ou está errado nas respostas (lista vazia = pode instalar). A versão é conferida por quem chama. */
export function validateWshAnswers(a: LocalWshAnswers): string[] {
  const errors: string[] = [];
  if (!a.dbHost.trim()) errors.push('Informe o endereço do banco.');
  if (!validPort(a.dbPort)) errors.push('A porta do banco precisa ser um número entre 1 e 65535.');
  if (!a.dbSid.trim()) errors.push('Informe o SID ou nome do serviço do banco.');
  const user = a.dbUser.trim().toUpperCase();
  if (!user) errors.push('Informe o usuário do banco.');
  else if (user === 'SYS' || user === 'SYSTEM') errors.push('O instalador do WSH não aceita os usuários SYS e SYSTEM.');
  if (!a.dbPassword && !a.connectionId) errors.push('Informe a senha do banco.');
  if (!validPort(a.wshPort)) errors.push('A porta do WSH precisa ser um número entre 1 e 65535.');
  if (!/^[A-Za-z]:\\[^<>"|?*]+$/.test(a.installPath.trim())) errors.push('A pasta de instalação precisa ser um caminho do Windows, como C:\\pcsist\\produtos\\winthor-integracao-core.');
  return errors;
}

const xml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\r\n]/g, ' ');
const entry = (key: string, value: string) => `    <entry key="${key}" value="${xml(value)}"/>`;
const PANELS = 'com.izforge.izpack.panels';
/** Pacotes da instalação completa, na ordem em que o instalador os declara. */
const PACKS = ['Configuração do APP', 'WSH', 'InstallService'];

/**
 * Arquivo de respostas (registro de instalação automática do IzPack) para o instalador do WSH. `passwordValue` é o
 * que o instalador guardaria depois da tela de senha: o MD5 em maiúsculas da senha em maiúsculas (ele transforma a
 * senha ao sair do campo; no modo automático o valor é usado como vier). Apague o arquivo depois de usar.
 */
export function buildWshAutoInstallXml(a: LocalWshAnswers, passwordValue: string): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    '<AutomatedInstallation langpack="bra">',
    `  <${PANELS}.htmlinfo.HTMLInfoPanel id="preinstall"/>`,
    `  <${PANELS}.licence.LicencePanel id="licence"/>`,
    `  <${PANELS}.installationgroup.InstallationGroupPanel id="installSelector">`,
    `    <group name="${WSH_INSTALL_GROUP}">`,
    ...PACKS.map((name) => `      <pack>${name}</pack>`),
    '    </group>',
    `  </${PANELS}.installationgroup.InstallationGroupPanel>`,
    `  <${PANELS}.target.TargetPanel id="targetpanel.1">`,
    `    <installpath>${xml(a.installPath.trim())}</installpath>`,
    `  </${PANELS}.target.TargetPanel>`,
    `  <${PANELS}.packs.PacksPanel id="treepackspanel.1">`,
    ...PACKS.map((name, index) => `    <pack index="${index}" name="${name}" selected="true"/>`),
    `  </${PANELS}.packs.PacksPanel>`,
    `  <${PANELS}.userinput.UserInputPanel id="panelConfigDataBase">`,
    entry('hostname', a.dbHost.trim()),
    entry('port', a.dbPort.trim()),
    entry('sid', a.dbSid.trim()),
    entry('dbusername', a.dbUser.trim()),
    entry('dbpassword', passwordValue),
    entry('wshport', a.wshPort.trim()),
    `  </${PANELS}.userinput.UserInputPanel>`,
    `  <${PANELS}.install.InstallPanel id="installPanel.1"/>`,
    `  <${PANELS}.process.ProcessPanel id="processPanel.1"/>`,
    `  <${PANELS}.htmlinfo.HTMLInfoPanel id="complete"/>`,
    `  <${PANELS}.finish.FinishPanel id="finish"/>`,
    '</AutomatedInstallation>',
    ''
  ].join('\n');
}

/**
 * Arquivo de valores iniciais (-defaults-file): diz ao instalador, antes da primeira tela, que é a instalação
 * completa. Com telas quem define isso é a tela de escolha; sem telas ela não define.
 */
export function buildWshDefaultsFile(): string {
  return `INSTALL_GROUP=${WSH_INSTALL_GROUP}\n`;
}

/** Campos que o Hub sabe responder na tela de configuração do instalador. */
export const WSH_AUTO_VARIABLES = ['dbpassword', 'dbusername', 'hostname', 'port', 'sid', 'wshport'];

/**
 * Campos que a tela de configuração de um instalador pede (userInputSpec.xml), sem os trechos comentados.
 * Versões antigas pedem outros dados (endereço e porta do WTA, por exemplo): aí o Hub não instala sem telas.
 */
export function wshInstallerSpecVariables(specXml: string): string[] {
  const live = specXml.replace(/<!--[\s\S]*?-->/g, '');
  return [...new Set([...live.matchAll(/\bvariable="([^"]+)"/g)].map((m) => m[1]))].sort();
}

export function wshInstallerSupportsAuto(specXml: string): boolean {
  return wshInstallerSpecVariables(specXml).join() === WSH_AUTO_VARIABLES.join();
}

/** Banco que o WTA instalado usa (do core.data.json dele): sugestão para o WSH apontar para o mesmo lugar. Sem senha. */
export interface WtaDbSuggestion {
  host: string;
  port: number;
  service: string;
  user: string;
}

/**
 * Lê o banco do `etc\br.com.pcsist.winthor.core.data.json` do WTA (lista de bancos; vale o primeiro Oracle). A senha
 * fica cifrada no arquivo e nunca é lida aqui.
 */
export function parseWtaCoreData(text: string): WtaDbSuggestion | undefined {
  try {
    const list: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
    const first = (Array.isArray(list) ? list : [list]).find((e): e is Record<string, unknown> => Boolean(e) && typeof e === 'object' && (e as Record<string, unknown>).vendor === 'oracle');
    if (!first) return undefined;
    const host = String(first.hostname ?? '').trim();
    const port = Number(first.port);
    const service = String(first.schema ?? '').trim();
    const user = String(first.dbusername ?? '').trim();
    return host && service && Number.isInteger(port) && port > 0 && port <= 65535 ? { host, port, service, user } : undefined;
  } catch {
    return undefined;
  }
}

/** Troca só host, porta e serviço do banco; o que o usuário já escolheu (conexão salva, usuário) não é mexido. */
export function wshAnswersFromWtaDb(a: LocalWshAnswers, db: WtaDbSuggestion): LocalWshAnswers {
  return { ...a, dbHost: db.host, dbPort: String(db.port), dbSid: db.service, dbUser: a.dbUser || db.user };
}

export interface LocalWshInstallCheck {
  success: boolean;
  isAdmin?: boolean;
  /** Banco do WTA instalado, quando o Hub achou o arquivo dele */
  wtaDb?: WtaDbSuggestion;
  error?: string;
}

export interface LocalWshAutoInstallResult {
  success: boolean;
  exitCode?: number;
  /** O serviço winthor-integracao-core apareceu depois da instalação */
  serviceFound?: boolean;
  logTail?: string;
  error?: string;
}
