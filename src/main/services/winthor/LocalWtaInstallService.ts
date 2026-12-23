import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  buildWtaAutoInstallXml,
  resolveDbEndpoint,
  scrubSecret,
  validateWtaAnswers,
  wtaAnswerPorts,
  WTA_INSTALLER_EXE,
  WTA_SERVERHOST_UPDATES,
  WTA_INSTALLER_JAR,
  WTA_INSTALLER_URL,
  type LocalWtaAnswers,
  type LocalWtaInspectResult,
  type LocalWtaInstallResult,
  type LocalWtaPortsResult,
  type LocalWtaProgress,
  type WtaDbEndpoint,
  type WtaDbMode
} from '../../../shared/localWtaInstall';
import { tailLines } from '../../../shared/localWshUpdate';

type Progress = (p: LocalWtaProgress) => void;

/** O que o serviço precisa do resto do app; injetado para os testes não baixarem nem executarem nada. */
export interface LocalWtaDeps {
  /** Serviço WinThor existe? Pasta da instalação? tnsnames.ora das Configurações? */
  current: () => Promise<{ serviceExists: boolean; root?: string; tnsnamesPath?: string }>;
  isAdmin: () => Promise<boolean>;
  /** Senha guardada nas Configurações para a conexão de banco escolhida */
  savedPassword: (connectionId: string) => string | undefined;
  portBusy: (port: number) => Promise<boolean>;
  download: (url: string, dest: string, onProgress: (percent: number | undefined, done: number) => void) => Promise<unknown>;
  /** Tira do arquivo só os itens pedidos, sem pastas */
  extractFiles: (archive: string, outDir: string, patterns: string[]) => Promise<void>;
  /** Extrai tudo, mantendo as pastas */
  extractTree: (archive: string, outDir: string) => Promise<void>;
  run: (file: string, args: string[], cwd: string) => Promise<{ code: number; output: string }>;
  openFile: (file: string) => Promise<boolean>;
  /**
   * Responde se a API de login do WTA já existe (qualquer resposta que não seja 404 ou falta de resposta). Com a
   * conferência e o reinício abaixo o Hub contorna o deadlock de subida do WTA (decisão 0006).
   */
  apiAnswers?: (httpPort: number) => Promise<boolean>;
  /** O banco aceita conexão neste host e porta? (o WTA e o WSH dependem dele) */
  dbReachable?: (host: string, port: number) => Promise<boolean>;
  /** Roda um UPDATE no banco do WinThor (devolve as linhas alteradas) */
  runDbUpdate?: (db: { host: string; port: number; service: string; mode: WtaDbMode; user: string; password: string }, sql: string, binds: Record<string, string>) => Promise<number>;
  /** Para e liga o serviço WinThor de novo */
  restartService?: () => Promise<boolean>;
}

/** Quanto esperar a API do WTA subir e quantas vezes reiniciar o serviço antes de desistir. */
export interface WtaApiWait {
  pollMs: number;
  timeoutMs: number;
  restarts: number;
}

const DEFAULT_API_WAIT: WtaApiWait = { pollMs: 15_000, timeoutMs: 6 * 60_000, restarts: 2 };

/** O listener respondeu, mas não conhece o serviço ou o SID pedido. */
const UNKNOWN_SERVICE = /ORA-125(?:05|14)|NJS-51[78]/;

/** Versão do JDK pelo arquivo `release` da pasta dele (ex.: 1.8.0_232); undefined quando não dá para ler. */
function jdkVersion(home: string): string | undefined {
  try {
    return /^JAVA_VERSION="?([^"\r\n]+)/m.exec(fs.readFileSync(path.join(home, 'release'), 'utf-8'))?.[1];
  } catch {
    return undefined;
  }
}

const isJava8 = (version: string) => /^(?:1\.8|8)(?:\D|$)/.test(version);

/** Procura um arquivo pelo nome dentro de uma pasta (o JDK vem numa subpasta do instalador). */
export function findFile(dir: string, name: string | RegExp, depth = 4): string | undefined {
  if (depth < 0 || !fs.existsSync(dir)) return undefined;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const hit = entries.find((e) => e.isFile() && (typeof name === 'string' ? e.name.toLowerCase() === name.toLowerCase() : name.test(e.name)));
  if (hit) return path.join(dir, hit.name);
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const found = findFile(path.join(dir, e.name), name, depth - 1);
    if (found) return found;
  }
  return undefined;
}

/**
 * Instala o WTA no Windows pelo instalador oficial (decisão 0006). Dois caminhos: abrir o instalador para a pessoa
 * seguir as telas, ou a instalação automática, em que o Hub entrega ao instalador um arquivo de respostas e ele
 * roda sem telas. A senha do banco é digitada na hora ou vem da conexão salva nas
 * Configurações (cifrada em disco); para o instalador ela vai num arquivo temporário, apagado ao fim.
 */
export class LocalWtaInstallService {
  constructor(
    private readonly deps: LocalWtaDeps,
    private readonly stageRoot: string = path.join(os.tmpdir(), 'hub-manager-wta-install'),
    private readonly apiWait: WtaApiWait = DEFAULT_API_WAIT
  ) {}

  /**
   * O WTA às vezes trava ao subir (deadlock entre o core-data e os WARs do pax-web): o serviço fica "rodando", mas o
   * login responde 404 para sempre. Espera a API aparecer e, se não aparecer, reinicia o serviço.
   */
  private async waitForApi(httpPort: number, onProgress: Progress, db?: WtaDbEndpoint, canRestart = true): Promise<{ apiReady: boolean; dbDown: boolean }> {
    const { apiAnswers, restartService, dbReachable } = this.deps;
    if (!apiAnswers) return { apiReady: true, dbDown: false };
    const { pollMs, timeoutMs, restarts } = this.apiWait;
    const dbUp = async () => !db || !dbReachable || (await dbReachable(db.host, db.port).catch(() => false));
    for (let attempt = 0; attempt <= restarts; attempt++) {
      onProgress({ message: attempt ? `Esperando a API do WTA depois do reinício ${attempt}…` : 'Esperando a API do WTA subir (pode levar alguns minutos)…' });
      const deadline = Date.now() + timeoutMs;
      do {
        if (await apiAnswers(httpPort).catch(() => false)) return { apiReady: true, dbDown: false };
        await new Promise((resolve) => setTimeout(resolve, pollMs));
      } while (Date.now() < deadline);
      // Sem banco o WTA não sobe por mais que se reinicie: o reinício só vale com o banco respondendo.
      if (!(await dbUp())) {
        onProgress({ message: `O banco ${db?.host}:${db?.port} não responde. Ligue o banco; reiniciar o WTA não resolve enquanto ele estiver fora.` });
        return { apiReady: false, dbDown: true };
      }
      if (attempt === restarts || !restartService || !canRestart) break;
      onProgress({ message: 'A API do WTA não subiu (o WTA travou na subida). Reiniciando o serviço WinThor…' });
      if (!(await restartService().catch(() => false))) break;
    }
    return { apiReady: false, dbDown: false };
  }

  /** Troca o `$serverhost` literal que o instalador deixa no banco; falha aqui não derruba a instalação, só avisa. */
  private async fixServerHostInDb(answers: LocalWtaAnswers, db: WtaDbEndpoint | undefined, serverHost: string, onProgress: Progress): Promise<{ changed: number; error?: string }> {
    const { runDbUpdate } = this.deps;
    if (!runDbUpdate || !db?.service) return { changed: 0 };
    const target = { host: db.host, port: db.port, service: db.service, user: answers.dbUser.trim(), password: answers.dbPassword };
    const updateAs = async (mode: WtaDbMode) => {
      let changed = 0;
      for (const u of WTA_SERVERHOST_UPDATES) changed += await runDbUpdate({ ...target, mode }, u.sql, u.binds(serverHost));
      return changed;
    };
    try {
      // O campo digitado aceita SID ou nome do serviço sem dizer qual: se o listener não conhece um, tenta o outro.
      const changed = await updateAs(db.mode ?? 'serviceName').catch((err: Error) => {
        if (db.mode || !UNKNOWN_SERVICE.test(err.message)) throw err;
        return updateAs('sid');
      });
      if (changed) onProgress({ message: `Endereço do WTA gravado no banco (${changed} parâmetro${changed > 1 ? 's' : ''} de PCPARAMFILIAL: ${serverHost}).` });
      return { changed };
    } catch (err) {
      const error = scrubSecret(`Não consegui acertar o endereço do WTA no banco (${(err as Error).message}). Se o WTA se desligar sozinho, troque IPMOBILE e URL_MENSAGEIRO de PCPARAMFILIAL por ${serverHost}.`, answers.dbPassword);
      onProgress({ message: error });
      return { changed: 0, error };
    }
  }

  public async inspect(): Promise<LocalWtaInspectResult> {
    try {
      const [current, isAdmin] = await Promise.all([this.deps.current(), this.deps.isAdmin()]);
      return { success: true, installed: current.serviceExists || Boolean(current.root), root: current.root, isAdmin, tnsnamesPath: current.tnsnamesPath };
    } catch (err) {
      return { success: false, error: `Não consegui conferir este Windows: ${(err as Error).message}` };
    }
  }

  public async checkPorts(answers: LocalWtaAnswers): Promise<LocalWtaPortsResult> {
    try {
      const ports = wtaAnswerPorts(answers);
      const flags = await Promise.all(ports.map((p) => this.deps.portBusy(p)));
      return { success: true, busy: ports.filter((_, i) => flags[i]) };
    } catch (err) {
      return { success: false, busy: [], error: (err as Error).message };
    }
  }

  /** Baixa o zip oficial (reaproveita se já estiver lá) e tira o instalador de dentro. */
  private async fetchInstaller(onProgress: Progress): Promise<string> {
    fs.mkdirSync(this.stageRoot, { recursive: true });
    const exe = path.join(this.stageRoot, WTA_INSTALLER_EXE);
    if (fs.existsSync(exe) && fs.statSync(exe).size) return exe;
    const zip = path.join(this.stageRoot, 'winthor-setup.zip');
    if (!fs.existsSync(zip) || !fs.statSync(zip).size) {
      onProgress({ message: 'Baixando o instalador do WTA (cerca de 420 MB)…', percent: 0 });
      await this.deps.download(WTA_INSTALLER_URL, zip, (percent, done) => onProgress({ message: `Baixando o instalador do WTA… ${(done / 1048576).toFixed(0)} MB`, percent }));
    }
    onProgress({ message: 'Abrindo o arquivo baixado…' });
    await this.deps.extractFiles(zip, this.stageRoot, [WTA_INSTALLER_EXE]);
    if (!fs.existsSync(exe)) throw new Error(`O arquivo baixado não traz o ${WTA_INSTALLER_EXE}.`);
    fs.rmSync(zip, { force: true });
    return exe;
  }

  /** Modo guiado: baixa e abre o instalador; a pessoa digita os valores nas telas dele. */
  public async downloadAndOpen(onProgress: Progress = () => {}): Promise<LocalWtaInstallResult> {
    try {
      const file = await this.fetchInstaller(onProgress);
      return { success: true, file, opened: await this.deps.openFile(file) };
    } catch (err) {
      return { success: false, error: `Não consegui baixar o instalador: ${(err as Error).message}` };
    }
  }

  /** Instalação automática: o instalador roda sem telas com as respostas informadas. */
  public async install(request: LocalWtaAnswers, onProgress: Progress = () => {}): Promise<LocalWtaInstallResult> {
    const errors = validateWtaAnswers(request);
    if (errors.length) return { success: false, error: errors.join(' ') };
    const dbPassword = request.dbPassword || (request.connectionId ? this.deps.savedPassword(request.connectionId) : undefined);
    if (!dbPassword) return { success: false, error: 'A conexão escolhida não tem senha salva nas Configurações. Digite a senha do banco.' };
    const answers = { ...request, dbPassword };
    let recordFile: string | undefined;
    try {
      const current = await this.deps.current();
      if (current.serviceExists || current.root) return { success: false, error: 'Já existe um WTA instalado neste Windows. A instalação automática só é feita em máquina sem WTA; para reinstalar, use o instalador.' };
      if (!(await this.deps.isAdmin())) return { success: false, error: 'O instalador cria serviços do Windows. Abra o Hub com "Executar como administrador" e repita.' };
      const ports = await this.checkPorts(answers);
      if (ports.busy.length) return { success: false, error: `Porta em uso neste computador: ${ports.busy.join(', ')}. Troque a porta ou pare quem a está usando.` };

      // Tudo depende do banco: sem ele o instalador até termina, mas o WTA e o WSH ficam esperando para sempre.
      let tnsText: string | undefined;
      if (answers.useTns) {
        try {
          tnsText = fs.readFileSync(answers.tnsnamesPath.trim(), 'utf-8');
        } catch {
          tnsText = undefined;
        }
      }
      const dbEndpoint = resolveDbEndpoint(answers, tnsText);
      if (dbEndpoint && this.deps.dbReachable && !(await this.deps.dbReachable(dbEndpoint.host, dbEndpoint.port).catch(() => false))) {
        return { success: false, error: `O banco ${dbEndpoint.host}:${dbEndpoint.port} (conforme ${answers.useTns ? 'o alias do tnsnames.ora' : 'o host e a porta informados'}) não responde. Ligue o banco antes de instalar.` };
      }
      // JDK e Artemis ficam ao lado da pasta do WTA (`produtos\winthor-jdk`, `produtos\artemis`); se já existem, não se mexe.
      const produtos = path.resolve(answers.installPath.trim(), '..');
      const jdkHome = path.join(produtos, 'winthor-jdk');
      const installJdk = !fs.existsSync(path.join(jdkHome, 'bin', 'java.exe'));
      const installArtemis = !fs.existsSync(path.join(produtos, 'artemis', 'version.properties'));
      if (!installJdk) {
        const version = jdkVersion(jdkHome);
        if (version && !isJava8(version)) {
          return { success: false, error: `O JDK em ${jdkHome} é o Java ${version}, e o WTA precisa do Java 8. O Hub não troca esse JDK porque o WSH e o ASD também o usam: coloque o Java 8 nessa pasta ou instale o WTA em outra.` };
        }
        onProgress({ message: version ? `Já existe um JDK do WinThor ao lado (Java ${version}): ele será mantido.` : 'Já existe um JDK do WinThor ao lado, mas não consegui ler a versão dele: ele será mantido. O WTA precisa do Java 8.' });
      }
      if (!installArtemis) onProgress({ message: 'Já existe um Artemis ao lado: ele será mantido.' });

      const exe = await this.fetchInstaller(onProgress);
      const unpacked = path.join(this.stageRoot, 'unpacked');
      let jar = findFile(unpacked, WTA_INSTALLER_JAR);
      if (!jar) {
        onProgress({ message: 'Desempacotando o instalador (pode levar alguns minutos)…' });
        fs.rmSync(unpacked, { recursive: true, force: true });
        fs.mkdirSync(unpacked, { recursive: true });
        await this.deps.extractTree(exe, unpacked);
        jar = findFile(unpacked, WTA_INSTALLER_JAR);
      }
      const java = findFile(unpacked, 'java.exe');
      if (!jar || !java) return { success: false, error: 'O instalador mudou de formato: não achei o Java ou o jar dentro dele. Use "Baixar e abrir o instalador".' };

      recordFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hub-wta-')), 'respostas.xml');
      // `localhost` está na lista de IPs válidos do WTA e não amarra a instalação a um IP que muda de rede em rede.
      const serverHost = (answers.serverHost ?? '').trim() || 'localhost';
      onProgress({ message: `Endereço do servidor WTA: ${serverHost}` });
      fs.writeFileSync(recordFile, buildWtaAutoInstallXml({ ...answers, serverHost }, crypto.randomBytes(24).toString('hex'), { installJdk, installArtemis }), { mode: 0o600 });
      onProgress({ message: 'Instalando o WTA (o instalador copia os arquivos, cria os serviços e liga; pode levar vários minutos)…' });
      const { code, output } = await this.deps.run(java, ['-jar', jar, recordFile], path.dirname(jar));
      const text = scrubSecret(output, answers.dbPassword);
      const serviceFound = (await this.deps.current()).serviceExists;
      const done = text.includes('Automated installation done') && !text.includes('Automated installation FAILED');
      if (done && serviceFound) {
        // O WTA que o instalador ligou leu o `$serverhost` e costuma já ter se desligado: com o banco acertado, reinicia
        // na hora em vez de esperar o tempo da API acabar para só então reiniciar.
        const hostFix = await this.fixServerHostInDb(answers, dbEndpoint, serverHost, onProgress);
        if (hostFix.changed > 0 && this.deps.restartService) {
          onProgress({ message: 'Reiniciando o serviço WinThor com o endereço acertado…' });
          await this.deps.restartService().catch(() => false);
        }
        // Com o endereço errado no banco o WTA se desliga a cada subida: reiniciar só gastaria tempo.
        const { apiReady, dbDown } = await this.waitForApi(Number(answers.httpPort), onProgress, dbEndpoint, !hostFix.error);
        return { success: true, exitCode: code, serviceFound, apiReady, dbDown, hostFixError: hostFix.error, logTail: tailLines(text) };
      }
      return {
        success: false,
        exitCode: code,
        serviceFound,
        logTail: tailLines(text),
        error: serviceFound ? 'O serviço WinThor foi criado, mas o instalador não confirmou que terminou. Veja a saída abaixo.' : 'O instalador não concluiu. Veja a saída abaixo; nada garante que a máquina ficou sem sobras, confira a pasta de instalação.'
      };
    } catch (err) {
      return { success: false, error: scrubSecret(`A instalação falhou: ${(err as Error).message}`, answers.dbPassword) };
    } finally {
      if (recordFile) fs.rmSync(path.dirname(recordFile), { recursive: true, force: true });
    }
  }
}
