import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  buildWtaAutoInstallXml,
  scrubSecret,
  validateWtaAnswers,
  wtaAnswerPorts,
  WTA_INSTALLER_EXE,
  WTA_INSTALLER_JAR,
  WTA_INSTALLER_URL,
  type LocalWtaAnswers,
  type LocalWtaInspectResult,
  type LocalWtaInstallResult,
  type LocalWtaPortsResult,
  type LocalWtaProgress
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
}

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
    private readonly stageRoot: string = path.join(os.tmpdir(), 'hub-manager-wta-install')
  ) {}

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
      fs.writeFileSync(recordFile, buildWtaAutoInstallXml(answers, crypto.randomBytes(24).toString('hex')), { mode: 0o600 });
      onProgress({ message: 'Instalando o WTA (o instalador copia os arquivos, cria os serviços e liga; pode levar vários minutos)…' });
      const { code, output } = await this.deps.run(java, ['-jar', jar, recordFile], path.dirname(jar));
      const text = scrubSecret(output, answers.dbPassword);
      const serviceFound = (await this.deps.current()).serviceExists;
      const done = text.includes('Automated installation done') && !text.includes('Automated installation FAILED');
      if (done && serviceFound) return { success: true, exitCode: code, serviceFound, logTail: tailLines(text) };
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
