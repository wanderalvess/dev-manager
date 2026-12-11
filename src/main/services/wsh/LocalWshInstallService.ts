import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { buildWshAutoInstallXml, buildWshDefaultsFile, validateWshAnswers, wshInstallerSupportsAuto, type LocalWshAnswers, type LocalWshAutoInstallResult, type LocalWshInstallCheck, type WtaDbSuggestion } from '../../../shared/localWshInstall';
import { tailLines } from '../../../shared/localWshUpdate';
import { scrubSecret } from '../../../shared/localWtaInstall';
import { isValidWshVersion, type WshUpdateProgress } from '../../../shared/wshUpdate';
import { findFile } from '../winthor/LocalWtaInstallService';

type Progress = (p: WshUpdateProgress) => void;

/** O que o serviço precisa do resto do app; injetado para os testes não baixarem nem executarem nada. */
export interface LocalWshInstallDeps {
  /** Serviço winthor-integracao-core existe? Pasta da instalação? */
  current: () => Promise<{ serviceExists: boolean; root?: string }>;
  isAdmin: () => Promise<boolean>;
  savedPassword: (connectionId: string) => string | undefined;
  portBusy: (port: number) => Promise<boolean>;
  /** Banco do WTA instalado (do core.data.json), para sugerir o mesmo ao WSH */
  wtaDb?: () => WtaDbSuggestion | undefined;
  /** O banco aceita conexão neste host e porta? */
  dbReachable?: (host: string, port: number) => Promise<boolean>;
  download: (version: string, dest: string, onProgress: (percent: number | undefined, done: number) => void) => Promise<unknown>;
  extractTree: (archive: string, outDir: string) => Promise<void>;
  /** userInputSpec.xml (a tela de configuração) de dentro do jar do instalador */
  readSpec: (jar: string) => Promise<string>;
  run: (file: string, args: string[], cwd: string) => Promise<{ code: number; output: string }>;
}

/** O que o instalador guarda no lugar da senha: MD5, em maiúsculas, da senha em maiúsculas. */
export function wshInstallerPasswordValue(password: string): string {
  return crypto.createHash('md5').update(password.toUpperCase(), 'utf8').digest('hex').toUpperCase();
}

/**
 * Primeira instalação do WSH sem telas: o Hub baixa o instalador oficial da versão escolhida, desempacota e roda o
 * Java que vem dentro dele com um arquivo de respostas (instalação completa). A senha do banco é digitada na hora ou
 * vem da conexão salva nas Configurações; para o instalador vai num arquivo temporário, apagado ao fim.
 */
export class LocalWshInstallService {
  constructor(
    private readonly deps: LocalWshInstallDeps,
    private readonly stageRoot: string = path.join(os.tmpdir(), 'hub-manager-wsh-install')
  ) {}

  public async check(): Promise<LocalWshInstallCheck> {
    try {
      return { success: true, isAdmin: await this.deps.isAdmin(), wtaDb: this.deps.wtaDb?.() };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  public async install(request: LocalWshAnswers, onProgress: Progress = () => {}): Promise<LocalWshAutoInstallResult> {
    const version = (request.version ?? '').trim();
    if (!isValidWshVersion(version)) return { success: false, error: 'Versão inválida. Use o formato 1.39.22.31.' };
    const errors = validateWshAnswers(request);
    if (errors.length) return { success: false, error: errors.join(' ') };
    const dbPassword = request.dbPassword || (request.connectionId ? this.deps.savedPassword(request.connectionId) : undefined);
    if (!dbPassword) return { success: false, error: 'A conexão escolhida não tem senha salva nas Configurações. Digite a senha do banco.' };
    const hidden = [dbPassword, wshInstallerPasswordValue(dbPassword)];
    const scrub = (text: string) => hidden.reduce((t, secret) => scrubSecret(t, secret), text);
    let tempDir: string | undefined;
    try {
      const current = await this.deps.current();
      if (current.serviceExists || current.root) return { success: false, error: 'Já existe um WSH instalado neste Windows. Para trocar de versão use "Atualizar o WSH pelo Hub".' };
      if (!(await this.deps.isAdmin())) return { success: false, error: 'O instalador cria um serviço do Windows. Abra o Hub com "Executar como administrador" e repita.' };
      if (await this.deps.portBusy(Number(request.wshPort))) return { success: false, error: `A porta ${request.wshPort} já está em uso neste computador. Escolha outra porta para o WSH.` };
      // Sem banco o instalador termina, mas o WSH fica horas em "Banco de dados indisponível" (a porta padrão 1521 não é a
      // do Oracle em Docker/WSL, por exemplo). Melhor recusar antes e dizer onde o Hub procurou.
      if (this.deps.dbReachable && !(await this.deps.dbReachable(request.dbHost.trim(), Number(request.dbPort)).catch(() => false))) {
        return { success: false, error: `O banco ${request.dbHost.trim()}:${request.dbPort.trim()} não responde. Confira o endereço e a porta (o Oracle em Docker ou WSL costuma usar outra porta que 1521) e ligue o banco antes de instalar.` };
      }

      const work = path.join(this.stageRoot, version);
      fs.mkdirSync(work, { recursive: true });
      const installer = path.join(work, 'installer.exe');
      if (!fs.existsSync(installer) || !fs.statSync(installer).size) {
        onProgress({ step: 'download', message: `Baixando o instalador ${version}…`, percent: 0 });
        await this.deps.download(version, installer, (percent, done) => onProgress({ step: 'download', message: `Baixando o instalador… ${(done / 1048576).toFixed(0)} MB`, percent }));
      }
      const unpacked = path.join(work, 'unpacked');
      const jarName = /^WSH-setup-.*\.jar$/i;
      let jar = findFile(unpacked, jarName);
      if (!jar) {
        onProgress({ step: 'extract', message: 'Desempacotando o instalador (pode levar alguns minutos)…' });
        fs.rmSync(unpacked, { recursive: true, force: true });
        fs.mkdirSync(unpacked, { recursive: true });
        await this.deps.extractTree(installer, unpacked);
        jar = findFile(unpacked, jarName);
      }
      const java = findFile(unpacked, 'java.exe');
      if (!jar || !java) return { success: false, error: 'O instalador mudou de formato: não achei o Java ou o jar dentro dele. Use "Baixar e abrir o instalador".' };

      if (!wshInstallerSupportsAuto(await this.deps.readSpec(jar))) {
        return { success: false, error: `O instalador da versão ${version} pede dados diferentes dos que o Hub sabe responder (é comum em versões antigas). Use "Baixar e abrir o instalador".` };
      }

      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-wsh-'));
      const record = path.join(tempDir, 'respostas.xml');
      const defaults = path.join(tempDir, 'inicio.properties');
      fs.writeFileSync(record, buildWshAutoInstallXml(request, hidden[1]), { mode: 0o600 });
      fs.writeFileSync(defaults, buildWshDefaultsFile());
      onProgress({ step: 'apply', message: 'Instalando o WSH (o instalador confere o banco, copia os arquivos, cria o serviço e liga)…' });
      const { code, output } = await this.deps.run(java, ['-jar', jar, '-defaults-file', defaults, record], path.dirname(jar));
      const text = scrub(output);
      const serviceFound = (await this.deps.current()).serviceExists;
      const done = text.includes('Automated installation done') && !text.includes('Automated installation FAILED');
      if (done && serviceFound) return { success: true, exitCode: code, serviceFound, logTail: tailLines(text) };
      return {
        success: false,
        exitCode: code,
        serviceFound,
        logTail: tailLines(text),
        error: serviceFound ? 'O serviço do WSH foi criado, mas o instalador não confirmou que terminou. Veja a saída abaixo.' : 'O instalador não concluiu. Veja a saída abaixo e confira se sobrou algo na pasta de instalação.'
      };
    } catch (err) {
      return { success: false, error: scrub(`A instalação falhou: ${(err as Error).message}`) };
    } finally {
      if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }
}
