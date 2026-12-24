import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import {
  pickDesktopFiles,
  summarizeDesktopFiles,
  WINTHOR_DESKTOP_DIR,
  type DesktopSourceFile,
  type LocalDesktopInstallResult,
  type LocalDesktopPlan,
  type LocalDesktopProgress
} from '../../../shared/localWinthorDesktop';
import { extractZipItem, readZipItems, type ZipItem } from '../../utils/zipArchive';

const TMP_SUFFIX = '.hub-parcial';
/** Sobra no disco além do que vai ser copiado: o Windows e o Spool precisam respirar */
const FREE_MARGIN = 500 * 1024 * 1024;

interface Source {
  name: string;
  files: DesktopSourceFile[];
  copy: (file: DesktopSourceFile, dest: string, signal: AbortSignal) => Promise<void>;
  /** CRC sem copiar: do índice (zip) ou lendo o arquivo (pasta) */
  crc: (file: DesktopSourceFile) => Promise<number>;
}

interface PlannedFile {
  file: DesktopSourceFile;
  dest: string;
  replace: boolean;
}

async function fileCrc(file: string): Promise<number> {
  let crc = 0;
  for await (const chunk of fs.createReadStream(file)) crc = zlib.crc32(chunk as Buffer, crc);
  return crc >>> 0;
}

async function openZip(file: string): Promise<Source> {
  const items = await readZipItems(file);
  const byName = new Map<string, ZipItem>(items.map((i) => [i.name, i]));
  return {
    name: path.basename(file),
    files: pickDesktopFiles(items.filter((i) => !/[\\/]$/.test(i.name)).map((i) => ({ path: i.name, size: i.size }))),
    copy: (f, dest, signal) => extractZipItem(file, byName.get(f.source)!, dest, signal),
    crc: async (f) => byName.get(f.source)!.crc32
  };
}

/** Lê a pasta do WinThor (ou a que a contém) sem entrar no Spool nem seguir atalhos. */
async function openFolder(dir: string): Promise<Source> {
  const entries: { path: string; size: number }[] = [];
  const walk = async (rel: string, depth: number): Promise<void> => {
    for (const e of await fs.promises.readdir(path.join(dir, rel), { withFileTypes: true })) {
      const child = path.join(rel, e.name);
      if (e.isFile()) entries.push({ path: child, size: (await fs.promises.stat(path.join(dir, child))).size });
      else if (e.isDirectory() && depth > 0 && !/^spool$/i.test(e.name)) await walk(child, depth - 1);
    }
  };
  // Escolheram a própria Prod: a leitura parte da pasta de cima, mas só dentro dela
  if (/^prod$/i.test(path.basename(dir))) {
    const prod = path.basename(dir);
    dir = path.dirname(dir);
    await walk(prod, 2);
  } else {
    await walk('', 4);
  }
  const root = dir;
  return {
    name: root,
    files: pickDesktopFiles(entries),
    copy: (f, dest) => fs.promises.copyFile(path.join(root, f.source), dest, fs.constants.COPYFILE_EXCL),
    crc: (f) => fileCrc(path.join(root, f.source))
  };
}

function explain(err: unknown, file: string): string {
  const { code, message } = err as NodeJS.ErrnoException;
  if (code === 'ENOSPC') return `O disco encheu ao copiar ${file}. Libere espaço e instale de novo: o que já foi copiado é aproveitado.`;
  if (code === 'EBUSY' || code === 'ETXTBSY') return `${file} está em uso. Feche o WinThor e as rotinas abertas e instale de novo.`;
  if (code === 'EPERM' || code === 'EACCES') return `O Windows não deixou gravar ${file}. Feche o WinThor e as rotinas; se repetir, abra o Hub com "Executar como administrador".`;
  if (code === 'ENOENT' || code === 'EIO' || code === 'ENETUNREACH') return `Não consegui ler ${file} no pacote. Confira se a pasta de rede ou o arquivo continua acessível.`;
  return `Falhou em ${file}: ${message}`;
}

/**
 * Copia o WinThor desktop do pacote do time para C:\Winthor. O pacote e o Winthor.ini são escolhidos numa janela aberta
 * pelo processo principal e ficam aqui: a tela nunca manda caminho. Nada é apagado; o que muda ganha uma cópia .bak.
 */
export class LocalDesktopInstallService {
  private source?: Source;
  private iniFile?: string;
  private running?: AbortController;

  constructor(
    private readonly targetDir: string = WINTHOR_DESKTOP_DIR,
    private readonly freeBytes: (dir: string) => number | undefined = defaultFreeBytes
  ) {}

  public async setSource(picked: string): Promise<{ success: boolean; error?: string }> {
    if (this.running) return { success: false, error: 'Espere a instalação terminar.' };
    try {
      const source = (await fs.promises.stat(picked)).isDirectory() ? await openFolder(picked) : await openZip(picked);
      if (!source.files.length) return { success: false, error: 'Não achei Prod\\PCINF000.EXE neste pacote. Escolha a pasta Winthor inteira, ou um zip dela.' };
      if (!source.files.some((f) => /^prod\/lib\//i.test(f.target))) return { success: false, error: 'O pacote tem o menu, mas não tem a pasta Prod\\Lib com as bibliotecas.' };
      this.source = source;
      return { success: true };
    } catch (err) {
      return { success: false, error: `Não consegui ler o pacote: ${(err as Error).message}` };
    }
  }

  public setIni(file: string): { success: boolean; error?: string } {
    if (!/^winthor\.ini$/i.test(path.basename(file))) return { success: false, error: 'Escolha um arquivo chamado Winthor.ini.' };
    this.iniFile = file;
    return { success: true };
  }

  public info() {
    return { source: this.source && summarizeDesktopFiles(this.source.name, this.source.files), iniFile: this.iniFile, freeBytes: this.freeBytes(this.targetDir) };
  }

  /** O que muda, sem gravar nada. Rotina e Winthor.ini que já existem ficam como estão. */
  private async planFiles(includeRoutines: boolean): Promise<{ todo: PlannedFile[]; same: number }> {
    const todo: PlannedFile[] = [];
    let same = 0;
    for (const file of this.source!.files) {
      if (file.kind === 'routine' && !includeRoutines) continue;
      if (file.kind === 'ini' && this.iniFile) continue;
      const dest = path.join(this.targetDir, ...file.target.split('/'));
      const current = await fs.promises.stat(dest).catch(() => undefined);
      if (!current) todo.push({ file, dest, replace: false });
      else if (file.kind !== 'core' || (current.size === file.size && (await fileCrc(dest)) === (await this.source!.crc(file)))) same++;
      else todo.push({ file, dest, replace: true });
    }
    return { todo, same };
  }

  public async plan(includeRoutines: boolean): Promise<LocalDesktopPlan> {
    const empty = { add: 0, replace: [], same: 0, bytes: 0 };
    if (!this.source) return { success: false, error: 'Escolha o pacote do WinThor.', ...empty };
    try {
      const { todo, same } = await this.planFiles(includeRoutines);
      const replace = todo.filter((t) => t.replace).map((t) => t.file.target.replace(/\//g, '\\'));
      return { success: true, add: todo.length - replace.length, replace, same, bytes: todo.reduce((sum, t) => sum + t.file.size, 0) };
    } catch (err) {
      return { success: false, error: `Não consegui comparar com ${this.targetDir}: ${(err as Error).message}`, ...empty };
    }
  }

  public cancel(): void {
    this.running?.abort();
  }

  public async install(includeRoutines: boolean, onProgress: (p: LocalDesktopProgress) => void): Promise<LocalDesktopInstallResult> {
    if (!this.source) return { success: false, error: 'Escolha o pacote do WinThor.' };
    if (this.running) return { success: false, error: 'A instalação já está em andamento.' };
    const run = new AbortController();
    this.running = run;
    let current = 'a pasta';
    let added = 0;
    let replaced = 0;
    try {
      const { todo } = await this.planFiles(includeRoutines);
      const bytes = todo.reduce((sum, t) => sum + t.file.size, 0);
      const free = this.freeBytes(this.targetDir);
      if (free !== undefined && free < bytes + FREE_MARGIN) return { success: false, error: 'Não há espaço livre no disco para esta cópia. Libere espaço ou copie só o menu e as bibliotecas.' };
      // O menu grava aqui ao abrir
      await fs.promises.mkdir(path.join(this.targetDir, 'Spool'), { recursive: true });
      let doneBytes = 0;
      for (const [i, item] of todo.entries()) {
        current = item.file.target.replace(/\//g, '\\');
        onProgress({ done: i, total: todo.length, file: current, percent: bytes ? Math.floor((doneBytes / bytes) * 100) : 0 });
        run.signal.throwIfAborted();
        await this.put(item.dest, item.replace, (dest) => this.source!.copy(item.file, dest, run.signal));
        if (item.replace) replaced++;
        else added++;
        doneBytes += item.file.size;
      }
      if (this.iniFile) {
        current = 'Prod\\Winthor.ini';
        const dest = path.join(this.targetDir, 'Prod', 'Winthor.ini');
        const exists = fs.existsSync(dest);
        if (!exists || (await fileCrc(dest)) !== (await fileCrc(this.iniFile))) {
          await this.put(dest, exists, (tmp) => fs.promises.copyFile(this.iniFile!, tmp, fs.constants.COPYFILE_EXCL));
          if (exists) replaced++;
          else added++;
        }
      }
      return { success: true, added, replaced };
    } catch (err) {
      if (run.signal.aborted) return { success: false, cancelled: true, added, replaced, error: 'Instalação cancelada. O que já foi copiado será aproveitado na próxima vez.' };
      return { success: false, added, replaced, error: explain(err, current) };
    } finally {
      this.running = undefined;
    }
  }

  /** Grava ao lado e só então troca: uma falha no meio nunca deixa o arquivo final pela metade. */
  private async put(dest: string, replace: boolean, write: (tmp: string) => Promise<void>): Promise<void> {
    const tmp = `${dest}${TMP_SUFFIX}`;
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    await fs.promises.rm(tmp, { force: true });
    try {
      await write(tmp);
      if (!replace) return await fs.promises.rename(tmp, dest);
      const backup = nextBackup(dest);
      await fs.promises.rename(dest, backup);
      try {
        await fs.promises.rename(tmp, dest);
      } catch (err) {
        await fs.promises.rename(backup, dest);
        throw err;
      }
    } finally {
      await fs.promises.rm(tmp, { force: true }).catch(() => undefined);
    }
  }
}

function nextBackup(file: string): string {
  let backup = `${file}.bak`;
  for (let n = 2; fs.existsSync(backup); n++) backup = `${file}.${n}.bak`;
  return backup;
}

/** Livre no disco do destino; a pasta pode ainda não existir. */
function defaultFreeBytes(dir: string): number | undefined {
  try {
    const { bavail, bsize } = fs.statfsSync(path.parse(dir).root);
    return bavail * bsize;
  } catch {
    return undefined;
  }
}
