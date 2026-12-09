import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  extraInnerPattern,
  extraInstallCommand,
  extraNeedsExtract,
  hasDotnet6,
  isExtraFile,
  LOCAL_EXTRAS,
  localExtra,
  nodeMajor,
  PDVSYNC_ENV_VARS,
  PDVSYNC_ROOT,
  pdvSyncBlockers,
  type LocalExtraId,
  type LocalExtraInstallResult,
  type LocalExtraProgress,
  type LocalExtrasStatusResult,
  type PdvSyncPrereqs
} from '../../../shared/localExtras';
import { tailLines } from '../../../shared/localWshUpdate';

type Progress = (p: LocalExtraProgress) => void;

/** O que o serviço precisa do resto do app; injetado para os testes não executarem nada. */
export interface LocalExtrasDeps {
  /** Serviços do Windows cujo nome ou nome de exibição casa com algum dos padrões */
  services: (patterns: string[]) => Promise<{ name: string; displayName?: string; state: string }[]>;
  isAdmin: () => Promise<boolean>;
  /** Saída de um comando de consulta (node -v, dotnet --list-runtimes); '' se não existir */
  query: (file: string, args: string[]) => Promise<string>;
  /** Variáveis de ambiente do Windows que existem (máquina ou usuário), dentre as pedidas */
  envVars: (names: string[]) => Promise<string[]>;
  extractFiles: (archive: string, outDir: string, patterns: string[]) => Promise<void>;
  extractTree: (archive: string, outDir: string) => Promise<void>;
  run: (file: string, args: string[], cwd: string) => Promise<{ code: number; output: string }>;
}

/** Roteiro que cria os serviços: o nome mudou entre versões do pacote (o guia do time cita instala_servicos.bat). */
const PDVSYNC_SCRIPTS = ['instala_servicos.bat', 'servicos.bat'];
const pdvSyncScript = (dir: string) => PDVSYNC_SCRIPTS.find((name) => fs.existsSync(path.join(dir, name)));

/** Pasta do pacote dentro do que foi extraído: a que tem o roteiro dos serviços (o pacote vem com uma pasta por fora). */
function findPackageRoot(dir: string, depth = 2): string | undefined {
  if (pdvSyncScript(dir)) return dir;
  if (depth <= 0) return undefined;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const found = e.isDirectory() ? findPackageRoot(path.join(dir, e.name), depth - 1) : undefined;
    if (found) return found;
  }
  return undefined;
}

/**
 * Complementos do ambiente local para a integração do PDV: diz o que já está instalado e instala, sem telas, a
 * partir do arquivo que a pessoa aponta. Nada aqui baixa instalador: os pacotes não têm endereço público.
 */
export class LocalExtrasService {
  constructor(
    private readonly deps: LocalExtrasDeps,
    private readonly pdvSyncRoot: string = PDVSYNC_ROOT
  ) {}

  private async pdvSyncPrereqs(): Promise<PdvSyncPrereqs> {
    const [node, dotnet, env] = await Promise.all([this.deps.query('node', ['-v']), this.deps.query('dotnet', ['--list-runtimes']), this.deps.envVars(PDVSYNC_ENV_VARS)]);
    return { node: nodeMajor(node), dotnet6: hasDotnet6(dotnet), rootExists: fs.existsSync(this.pdvSyncRoot), missingEnv: PDVSYNC_ENV_VARS.filter((v) => !env.includes(v)) };
  }

  public async status(): Promise<LocalExtrasStatusResult> {
    try {
      const extras = await Promise.all(
        LOCAL_EXTRAS.map(async (extra) => ({
          id: extra.id,
          services: await this.deps.services(extra.servicePatterns),
          prereqs: extra.id === 'pdvsync' ? await this.pdvSyncPrereqs() : undefined
        }))
      );
      return { success: true, isAdmin: await this.deps.isAdmin(), extras };
    } catch (err) {
      return { success: false, error: `Não consegui conferir este Windows: ${(err as Error).message}` };
    }
  }

  public async install(id: LocalExtraId, file: string, onProgress: Progress = () => {}): Promise<LocalExtraInstallResult> {
    const extra = localExtra(id);
    if (!extra) return { success: false, error: 'Complemento desconhecido.' };
    if (!isExtraFile(id, file) || !fs.existsSync(file)) return { success: false, error: `Arquivo inválido: escolha ${extra.fileHint}.` };
    const work = fs.mkdtempSync(path.join(os.tmpdir(), `hub-${id}-`));
    try {
      if (!(await this.deps.isAdmin())) return { success: false, error: 'A instalação cria serviços do Windows. Abra o Hub com "Executar como administrador" e repita.' };
      if ((await this.deps.services(extra.servicePatterns)).length) return { success: false, error: `${extra.name} já está instalado neste Windows.` };
      return id === 'pdvsync' ? await this.installPdvSync(file, work, onProgress) : await this.runInstaller(id, file, work, onProgress);
    } catch (err) {
      return { success: false, error: `A instalação falhou: ${(err as Error).message}` };
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
  }

  private async runInstaller(id: 'sitef' | 'faturamento', file: string, work: string, onProgress: Progress): Promise<LocalExtraInstallResult> {
    let installer = file;
    if (extraNeedsExtract(id, file)) {
      onProgress({ id, message: 'Abrindo o arquivo…' });
      await this.deps.extractFiles(file, work, [extraInnerPattern(id)]);
      const wanted = extraInnerPattern(id).slice(1);
      const inner = fs.readdirSync(work).find((f) => f.toLowerCase().endsWith(wanted));
      if (!inner) return { success: false, error: `Não achei um instalador (${wanted}) dentro do arquivo.` };
      installer = path.join(work, inner);
    }
    const logFile = path.join(work, 'instalacao.log');
    const command = extraInstallCommand(id, installer, logFile);
    onProgress({ id, message: 'Instalando (sem telas; pode levar alguns minutos)…' });
    const { code, output } = await this.deps.run(command.file, command.args, work);
    // msiexec grava o log em UTF-16; o Inno Setup, em texto comum
    const log = fs.existsSync(logFile) ? fs.readFileSync(logFile).toString(id === 'sitef' ? 'utf16le' : 'utf8') : output;
    if (command.okCodes.includes(code)) return { success: true, exitCode: code };
    return { success: false, exitCode: code, logTail: tailLines(log), error: `O instalador terminou com o código ${code}. Veja o fim do registro abaixo.` };
  }

  private async installPdvSync(file: string, work: string, onProgress: Progress): Promise<LocalExtraInstallResult> {
    const blockers = pdvSyncBlockers(await this.pdvSyncPrereqs());
    if (blockers.length) return { success: false, error: blockers.join(' ') };
    onProgress({ id: 'pdvsync', message: 'Abrindo o pacote (são mais de mil arquivos)…' });
    await this.deps.extractTree(file, work);
    const source = findPackageRoot(work);
    if (!source) return { success: false, error: 'O arquivo não parece o pacote do PDVSync: não achei o instala_servicos.bat nem o servicos.bat dentro dele.' };
    onProgress({ id: 'pdvsync', message: `Copiando para ${this.pdvSyncRoot}…` });
    fs.cpSync(source, this.pdvSyncRoot, { recursive: true });
    onProgress({ id: 'pdvsync', message: 'Criando e ligando os serviços e baixando as dependências (npm install)…' });
    const { code, output } = await this.deps.run('cmd.exe', ['/d', '/c', pdvSyncScript(source) ?? PDVSYNC_SCRIPTS[1]], this.pdvSyncRoot);
    const services = await this.deps.services(localExtra('pdvsync')?.servicePatterns ?? []);
    if (services.length >= 3) return { success: true, exitCode: code, logTail: tailLines(output, 15) };
    return { success: false, exitCode: code, logTail: tailLines(output), error: `Os arquivos foram copiados para ${this.pdvSyncRoot}, mas os serviços do PDVSync não apareceram. Veja a saída abaixo.` };
  }
}
