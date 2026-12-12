import fs from 'fs';
import os from 'os';
import path from 'path';
import type { ServiceState } from '../../../shared/types';
import { parseWshDependencies } from '../../../shared/infrVersionManifest';
import { compareWshVersions, isSupportedLocalWshFile, isValidWshVersion, parseJarManifest, wshInstallerFileName, wshJarBackupPath, WSH_STARTED_MARKER, type WshRequiredFeature, type WshUpdateProgress } from '../../../shared/wshUpdate';
import {
  isLocalWshBackupName,
  LOCAL_WSH_JAR,
  localWshBackups,
  tailLines,
  type LocalWshApplyResult,
  type LocalWshInspectResult,
  type LocalWshInstallerResult,
  type LocalWshPrepareRequest,
  type LocalWshPrepareResult
} from '../../../shared/localWshUpdate';
import { downloadInstaller } from './wshInstallerDownload';
import { jarFromInstaller } from './wshInstallerStage';
import { extractFromArchive } from './sevenZipExtract';

type Progress = (p: WshUpdateProgress) => void;

/** O que o serviço precisa do resto do app; injetado para os testes não tocarem em serviço do Windows nem na rede. */
export interface LocalWshDeps {
  /** Pasta da instalação do WSH, ou undefined quando não está instalado */
  findRoot: () => string | undefined;
  serviceState: () => Promise<ServiceState>;
  startService: () => Promise<boolean>;
  stopService: () => Promise<boolean>;
  /** MANIFEST.MF e dependencies.json de dentro de um jar */
  readJar: (jar: string) => Promise<{ manifest: string; dependencies: string }>;
  /** Jar do WSH tirado de um instalador (.exe) */
  jarFromInstaller: (installer: string, workDir: string) => Promise<{ jar: Buffer; manifest: string; dependencies: string }>;
  download: (version: string, dest: string, onProgress: (percent: number | undefined, done: number) => void) => Promise<unknown>;
  openFile: (file: string) => Promise<boolean>;
  sleep: (ms: number) => Promise<void>;
}

const WAIT_STATE_MS = 90_000;
const WAIT_STARTED_MS = 180_000;
const NO_ADMIN = 'O Windows recusou. Abra o Hub com "Executar como administrador" e repita.';

/** Lê o manifest e as dependências de um jar com o 7-Zip embutido (o jar é um zip). */
export async function readJarWithSevenZip(jar: string): Promise<{ manifest: string; dependencies: string }> {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-wsh-jar-'));
  try {
    await extractFromArchive(jar, out, ['META-INF/MANIFEST.MF', 'BOOT-INF/classes/dependencies.json'], 60000);
    const read = (name: string) => (fs.existsSync(path.join(out, name)) ? fs.readFileSync(path.join(out, name), 'utf8') : '');
    return { manifest: read('MANIFEST.MF'), dependencies: read('dependencies.json') || '[]' };
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
}

export const defaultLocalWshIo: Pick<LocalWshDeps, 'readJar' | 'jarFromInstaller' | 'download' | 'sleep'> = {
  readJar: readJarWithSevenZip,
  jarFromInstaller: async (installer, workDir) => {
    const rebuilt = await jarFromInstaller(installer, workDir);
    return { jar: rebuilt.jar, manifest: rebuilt.files['META-INF/MANIFEST.MF']?.toString('utf8') || '', dependencies: rebuilt.files['BOOT-INF/classes/dependencies.json']?.toString('utf8') || '[]' };
  },
  download: downloadInstaller,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms))
};

/**
 * Atualiza o WSH instalado no Windows: baixa o instalador oficial, tira o jar de dentro (nada do instalador é
 * executado), para o serviço, guarda o jar atual ao lado, grava o novo e liga o serviço de novo. Também baixa e abre
 * o instalador para a primeira instalação, que continua sendo feita pela pessoa nas telas dele.
 */
export class LocalWshUpdateService {
  constructor(
    private readonly deps: LocalWshDeps,
    private readonly stageRoot: string = path.join(os.tmpdir(), 'hub-manager-wsh-update')
  ) {}

  private stageDir(version: string): string {
    return path.join(this.stageRoot, version);
  }

  private requires(dependencies: string): WshRequiredFeature[] {
    try {
      return parseWshDependencies(dependencies).map(({ service, version }) => ({ service, version }));
    } catch {
      return [];
    }
  }

  public async inspect(): Promise<LocalWshInspectResult> {
    try {
      const serviceState = await this.deps.serviceState();
      const root = this.deps.findRoot();
      if (!root) return { success: true, serviceState };
      const jarPath = path.join(root, LOCAL_WSH_JAR);
      if (!fs.existsSync(jarPath)) return { success: true, root, serviceState, error: `Não achei ${LOCAL_WSH_JAR} em ${root}.` };
      const { manifest } = await this.deps.readJar(jarPath);
      const backups = localWshBackups(fs.readdirSync(root).map((name) => ({ name, mtimeMs: fs.statSync(path.join(root, name)).mtimeMs })));
      return { success: true, root, jarPath, version: parseJarManifest(manifest).version, serviceState, backups };
    } catch (err) {
      return { success: false, error: `Não consegui ler a instalação do WSH: ${(err as Error).message}` };
    }
  }

  /** Baixa o instalador da versão para a pasta temporária do Hub (reaproveita se já estiver lá). */
  private async fetchInstaller(version: string, onProgress: Progress): Promise<string> {
    const work = this.stageDir(version);
    fs.mkdirSync(work, { recursive: true });
    const installer = path.join(work, 'installer.exe');
    if (!fs.existsSync(installer) || !fs.statSync(installer).size) {
      onProgress({ step: 'download', message: `Baixando o instalador ${version}…`, percent: 0 });
      await this.deps.download(version, installer, (percent, done) => onProgress({ step: 'download', message: `Baixando o instalador… ${(done / 1048576).toFixed(0)} MB`, percent }));
    }
    return installer;
  }

  /** Prepara o jar novo sem tocar na instalação: baixa (ou abre o arquivo escolhido), confere que é o WSH e a versão. */
  public async prepare(req: LocalWshPrepareRequest, onProgress: Progress = () => {}): Promise<LocalWshPrepareResult> {
    const local = req.localFile?.trim();
    const typed = req.version?.trim() ?? '';
    if (local) {
      if (!isSupportedLocalWshFile(local) || !fs.existsSync(local)) return { success: false, error: 'Arquivo inválido: escolha o instalador (.exe) ou o jar (.jar) em um disco deste computador.' };
    } else if (!isValidWshVersion(typed)) {
      return { success: false, error: 'Versão inválida. Use o formato 1.39.22.31.' };
    }
    try {
      const current = await this.inspect();
      let jar: Buffer;
      let manifestText: string;
      let dependencies: string;
      if (local && /\.jar$/i.test(local)) {
        onProgress({ step: 'extract', message: 'Lendo o jar escolhido…' });
        ({ manifest: manifestText, dependencies } = await this.deps.readJar(local));
        jar = fs.readFileSync(local);
      } else {
        const installer = local || (await this.fetchInstaller(typed, onProgress));
        const work = local ? path.join(this.stageRoot, '_local') : this.stageDir(typed);
        fs.mkdirSync(work, { recursive: true });
        onProgress({ step: 'extract', message: 'Abrindo o instalador (alguns segundos)…' });
        ({ jar, manifest: manifestText, dependencies } = await this.deps.jarFromInstaller(installer, work));
      }
      const manifest = parseJarManifest(manifestText);
      if (!manifest.startClass?.includes('WinthorSmartHubeApplication')) throw new Error('O arquivo não é o jar do WSH (winthor-integracao-core).');
      if (!manifest.version || !isValidWshVersion(manifest.version)) throw new Error('O jar não informa a versão (Implementation-Version).');
      if (!local && manifest.version !== typed) throw new Error(`O instalador traz a versão ${manifest.version}, não a ${typed}.`);
      const version = manifest.version;
      fs.mkdirSync(this.stageDir(version), { recursive: true });
      fs.writeFileSync(path.join(this.stageDir(version), LOCAL_WSH_JAR), jar);
      return { success: true, version, verdict: compareWshVersions(current.version, version), sizeBytes: jar.length, requires: this.requires(dependencies) };
    } catch (err) {
      return { success: false, error: (err as Error).message || String(err) };
    }
  }

  private async waitState(wanted: ServiceState, limitMs: number): Promise<boolean> {
    for (let waited = 0; waited <= limitMs; waited += 2000) {
      if ((await this.deps.serviceState()) === wanted) return true;
      await this.deps.sleep(2000);
    }
    return false;
  }

  /** Liga o serviço e espera o WSH dizer no log que subiu (ou, sem log, o serviço ficar em execução). */
  private async startAndWait(root: string, onProgress: Progress): Promise<{ started: boolean; logTail: string }> {
    const logFile = path.join(root, 'logs', 'winthor-integracao-core.out.log');
    const sizeBefore = fs.existsSync(logFile) ? fs.statSync(logFile).size : 0;
    onProgress({ step: 'restart', message: 'Ligando o serviço do WSH…' });
    if (!(await this.deps.startService())) return { started: false, logTail: NO_ADMIN };
    const newLog = () => {
      if (!fs.existsSync(logFile)) return '';
      const size = fs.statSync(logFile).size;
      // O log pode ter sido rotacionado: se encolheu, lê do começo
      const from = size >= sizeBefore ? sizeBefore : 0;
      const fd = fs.openSync(logFile, 'r');
      try {
        const buf = Buffer.alloc(Math.min(size - from, 512 * 1024));
        fs.readSync(fd, buf, 0, buf.length, Math.max(from, size - buf.length));
        return buf.toString('utf8');
      } finally {
        fs.closeSync(fd);
      }
    };
    let log = '';
    for (let waited = 0; waited <= WAIT_STARTED_MS; waited += 4000) {
      onProgress({ step: 'wait', message: 'Esperando o WSH subir…' });
      await this.deps.sleep(4000);
      log = newLog();
      if (log.includes(WSH_STARTED_MARKER)) return { started: true, logTail: tailLines(log) };
      const state = await this.deps.serviceState();
      if (state === 'STOPPED') break;
      // Sem log para ler, o serviço em execução é o melhor sinal que há
      if (!fs.existsSync(logFile) && state === 'RUNNING') return { started: true, logTail: '' };
    }
    return { started: false, logTail: tailLines(log) };
  }

  /** Para o serviço, troca o jar (o atual vira backup ao lado) e liga de novo. */
  private async swap(source: string, backupOf: string | undefined, onProgress: Progress): Promise<LocalWshApplyResult> {
    const current = await this.inspect();
    if (!current.success || !current.root || !current.jarPath) return { success: false, error: current.error || 'O WSH não está instalado neste Windows.' };
    const { root, jarPath } = current;
    try {
      if (current.serviceState !== 'STOPPED') {
        onProgress({ step: 'apply', message: 'Parando o serviço do WSH…' });
        if (!(await this.deps.stopService())) return { success: false, error: `Não consegui parar o serviço do WSH. ${NO_ADMIN}` };
        if (!(await this.waitState('STOPPED', WAIT_STATE_MS))) return { success: false, error: 'O serviço do WSH não parou em 90 segundos. Nada foi trocado.' };
      }
      onProgress({ step: 'apply', message: 'Guardando o jar atual e gravando o novo…' });
      let backup: string | undefined;
      if (backupOf !== undefined) {
        backup = wshJarBackupPath(jarPath, backupOf || current.version);
        fs.copyFileSync(jarPath, backup);
      }
      fs.copyFileSync(source, `${jarPath}.new`);
      fs.renameSync(`${jarPath}.new`, jarPath);
      const { started, logTail } = await this.startAndWait(root, onProgress);
      return { success: true, started, backup: backup ? path.basename(backup) : undefined, logTail };
    } catch (err) {
      const e = err as NodeJS.ErrnoException;
      const denied = e.code === 'EPERM' || e.code === 'EACCES' || e.code === 'EBUSY';
      return { success: false, error: `Não foi possível trocar o jar: ${e.message}${denied ? ' (arquivo em uso ou sem permissão; confira se o serviço parou e se o Hub está como administrador)' : ''}` };
    }
  }

  public apply(version: string, onProgress: Progress = () => {}): Promise<LocalWshApplyResult> {
    const v = (version ?? '').trim();
    if (!isValidWshVersion(v)) return Promise.resolve({ success: false, error: 'Versão inválida.' });
    const staged = path.join(this.stageDir(v), LOCAL_WSH_JAR);
    if (!fs.existsSync(staged)) return Promise.resolve({ success: false, error: 'O jar não está preparado. Clique em "Baixar e conferir" antes.' });
    return this.swap(staged, '', onProgress);
  }

  /** Volta ao backup escolhido (por padrão, o mais recente). O jar que sai não vira backup. */
  public async rollback(backup: string | undefined, onProgress: Progress = () => {}): Promise<LocalWshApplyResult> {
    const current = await this.inspect();
    const name = backup || current.backups?.[0];
    if (!current.root || !name || !isLocalWshBackupName(name) || !current.backups?.includes(name)) return { success: false, error: 'Não há backup do jar para restaurar.' };
    const result = await this.swap(path.join(current.root, name), undefined, onProgress);
    return { ...result, backup: name };
  }

  /** Primeira instalação: baixa o instalador e abre; a pessoa segue as telas dele (opção 1). */
  public async downloadAndOpenInstaller(version: string, onProgress: Progress = () => {}): Promise<LocalWshInstallerResult> {
    const v = (version ?? '').trim();
    if (!isValidWshVersion(v)) return { success: false, error: 'Versão inválida. Use o formato 1.39.22.31.' };
    try {
      const staged = await this.fetchInstaller(v, onProgress);
      // Com o nome oficial, para a pessoa reconhecer o arquivo e o Windows mostrar o nome certo no aviso de administrador
      const file = path.join(this.stageDir(v), wshInstallerFileName(v));
      if (!fs.existsSync(file)) fs.copyFileSync(staged, file);
      return { success: true, file, opened: await this.deps.openFile(file) };
    } catch (err) {
      return { success: false, error: `Não consegui baixar o instalador: ${(err as Error).message}` };
    }
  }
}
