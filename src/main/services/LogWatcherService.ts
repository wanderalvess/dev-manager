import fs from 'fs';
import path from 'path';
import iconv from 'iconv-lite';
import { LogWatchStatus, LogChunkEvent, RealtimeLogSource } from '../../shared/types';
import { isInsideDir, isLogFilePath, isSafeLocalPath } from '../utils/security';
import { getAppDataDir } from './ConfigService';

export type LogEncoding = NonNullable<RealtimeLogSource['encoding']>;
type LogDecoder = ReturnType<typeof iconv.getDecoder>;

/** O Buffer do Node não conhece windows-1252. O decodificador guarda o caractere cortado entre duas leituras. */
function createLogDecoder(encoding: LogEncoding): LogDecoder {
  return iconv.getDecoder(iconv.encodingExists(encoding) ? encoding : 'utf-8');
}

interface ActiveWatcher {
  sourceId: string;
  filePath: string;
  encoding: LogEncoding;
  decoder: LogDecoder;
  /** Última falha de leitura, devolvida no status até a leitura voltar a funcionar. */
  readError?: string;
  lastOffset: number;
  lastMtimeMs: number;
  /** Identidade do arquivo no disco: muda quando a rotação cria outro com o mesmo nome. */
  fileId?: number;
  timer: NodeJS.Timeout | null;
  fsWatcher: fs.FSWatcher | null;
  onChunk: (event: LogChunkEvent) => void;
  partialLine: string;
}

/** Caminho local legível pelo visualizador de logs: nunca a pasta de dados do app (config.json e chave de criptografia). */
function isReadableLogPath(filePath: string): boolean {
  return isSafeLocalPath(filePath) && !isInsideDir(filePath, getAppDataDir());
}

export class LogWatcherService {
  private watchers = new Map<string, ActiveWatcher>();

  /**
   * Verifica o status físico do arquivo de log no sistema operacional.
   */
  public checkFile(filePath: string, sourceId: string = ''): LogWatchStatus {
    if (!filePath || typeof filePath !== 'string' || !isReadableLogPath(filePath)) {
      return {
        sourceId,
        filePath: filePath || '',
        exists: false,
        fileSizeBytes: 0,
        watching: this.watchers.has(sourceId),
        error: 'Caminho de arquivo inválido ou não seguro'
      };
    }

    try {
      if (fs.existsSync(filePath)) {
        const stat = fs.statSync(filePath);
        return {
          sourceId,
          filePath,
          exists: true,
          fileSizeBytes: stat.size,
          lastModified: stat.mtime.toISOString(),
          watching: this.watchers.has(sourceId),
          error: this.watchers.get(sourceId)?.readError
        };
      }
      return {
        sourceId,
        filePath,
        exists: false,
        fileSizeBytes: 0,
        watching: this.watchers.has(sourceId)
      };
    } catch (err: any) {
      return {
        sourceId,
        filePath,
        exists: false,
        fileSizeBytes: 0,
        watching: this.watchers.has(sourceId),
        error: err.message || 'Erro ao acessar arquivo'
      };
    }
  }

  /**
   * Lê eficientemente as últimas linhas do arquivo especificado.
   * Evita ler o arquivo inteiro na memória caso ele tenha centenas de megabytes.
   */
  public async readLastLines(
    filePath: string,
    maxLines: number = 300,
    encoding: LogEncoding = 'utf-8'
  ): Promise<{ lines: string[]; fileSizeBytes: number }> {
    if (!filePath || !isReadableLogPath(filePath) || !fs.existsSync(filePath)) {
      return { lines: [], fileSizeBytes: 0 };
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;

    if (fileSize === 0) {
      return { lines: [], fileSizeBytes: 0 };
    }

    // Lê até 512KB finais ou o arquivo todo se for menor
    const CHUNK_SIZE = Math.min(fileSize, 512 * 1024);
    const startPosition = fileSize - CHUNK_SIZE;

    const buffer = Buffer.alloc(CHUNK_SIZE);
    const fd = fs.openSync(filePath, 'r');
    try {
      fs.readSync(fd, buffer, 0, CHUNK_SIZE, startPosition);
    } finally {
      fs.closeSync(fd);
    }

    const content = createLogDecoder(encoding).write(buffer);
    const rawLines = content.split(/\r?\n/);

    // O buffer sempre vai até o fim do arquivo, então uma quebra de linha final gera
    // um último elemento vazio no split que não representa uma linha real do log.
    if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') {
      rawLines.pop();
    }

    // Se lemos apenas uma fatia no meio do arquivo, a primeira linha pode estar cortada
    if (startPosition > 0 && rawLines.length > 1) {
      rawLines.shift();
    }

    // Pega as últimas N linhas
    const lines = rawLines.slice(Math.max(0, rawLines.length - maxLines));
    return { lines, fileSizeBytes: fileSize };
  }

  /**
   * Inicia o monitoramento contínuo (tail -f) de um arquivo de log.
   */
  public async startWatch(
    sourceId: string,
    filePath: string,
    onChunk: (event: LogChunkEvent) => void,
    initialLinesCount: number = 300,
    encoding: LogEncoding = 'utf-8'
  ): Promise<{ status: LogWatchStatus; initialLines: string[] }> {
    // Para watcher anterior desta fonte se já estiver ativo
    this.stopWatch(sourceId);

    const status = this.checkFile(filePath, sourceId);
    let initialLines: string[] = [];
    let currentOffset = 0;
    let mtimeMs = 0;
    let fileId: number | undefined;

    if (status.exists) {
      try {
        const readResult = await this.readLastLines(filePath, initialLinesCount, encoding);
        initialLines = readResult.lines;
        currentOffset = readResult.fileSizeBytes;
        const stat = fs.statSync(filePath);
        mtimeMs = stat.mtimeMs;
        fileId = stat.ino;
      } catch (err: any) {
        status.error = err?.message || 'Erro ao ler o arquivo';
        console.warn(`[LogWatcherService] Erro ao ler linhas iniciais de ${filePath}:`, err);
      }
    }

    const watcherInfo: ActiveWatcher = {
      sourceId,
      filePath,
      encoding,
      decoder: createLogDecoder(encoding),
      readError: status.exists ? status.error : undefined,
      lastOffset: currentOffset,
      lastMtimeMs: mtimeMs,
      fileId,
      timer: null,
      fsWatcher: null,
      onChunk,
      partialLine: ''
    };

    // Polling rápido e seguro (600ms) - garante leitura mesmo com locks no Windows
    watcherInfo.timer = setInterval(() => {
      this.pollFileDelta(watcherInfo);
    }, 600);

    // Tenta também fs.watch nativo para acionamento imediato quando o SO suportar
    try {
      if (fs.existsSync(filePath)) {
        watcherInfo.fsWatcher = fs.watch(filePath, { persistent: false }, () => {
          this.pollFileDelta(watcherInfo);
        });
        // Sem ouvinte, um erro do sistema (arquivo removido, rede fora) derrubaria o processo; o polling continua lendo.
        watcherInfo.fsWatcher.on('error', () => watcherInfo.fsWatcher?.close());
      }
    } catch {
      // Ignora erro de fs.watch nativo se não suportado no SO/arquivo
    }

    this.watchers.set(sourceId, watcherInfo);
    status.watching = true;

    return { status, initialLines };
  }

  /** O arquivo recomeçou: descarta a linha e o caractere que estavam pela metade. */
  private resetText(watcher: ActiveWatcher) {
    watcher.partialLine = '';
    watcher.decoder = createLogDecoder(watcher.encoding);
  }

  /**
   * Processa novos bytes adicionados ao arquivo (delta).
   */
  private pollFileDelta(watcher: ActiveWatcher) {
    const { sourceId, filePath, onChunk } = watcher;

    try {
      if (!fs.existsSync(filePath)) {
        // Se o arquivo foi removido ou não existe ainda
        if (watcher.lastOffset > 0) {
          watcher.lastOffset = 0;
          watcher.lastMtimeMs = 0;
          this.resetText(watcher);
          onChunk({
            sourceId,
            filePath,
            lines: ['[LogWatcher] Arquivo foi removido ou rotacionado pelo serviço.'],
            truncatedOrRotated: true,
            timestamp: new Date().toISOString()
          });
        }
        return;
      }

      const stat = fs.statSync(filePath);

      // Tamanho menor, ou outro arquivo com o mesmo nome (que pode já ter passado do tamanho lido): recomeça do início
      const replaced = watcher.lastOffset > 0 && Boolean(watcher.fileId) && stat.ino !== watcher.fileId;
      watcher.fileId = stat.ino;
      if (stat.size < watcher.lastOffset || replaced) {
        watcher.lastOffset = 0;
        watcher.lastMtimeMs = stat.mtimeMs;
        this.resetText(watcher);
        onChunk({
          sourceId,
          filePath,
          lines: ['[LogWatcher] Arquivo foi limpo ou rotacionado.'],
          truncatedOrRotated: true,
          timestamp: new Date().toISOString()
        });
      }

      // Se há novos bytes gravados
      if (stat.size > watcher.lastOffset) {
        const deltaBytes = stat.size - watcher.lastOffset;
        const buffer = Buffer.alloc(deltaBytes);

        const fd = fs.openSync(filePath, 'r');
        try {
          fs.readSync(fd, buffer, 0, deltaBytes, watcher.lastOffset);
        } finally {
          fs.closeSync(fd);
        }

        const rawText = watcher.partialLine + watcher.decoder.write(buffer);
        watcher.lastOffset = stat.size;
        watcher.lastMtimeMs = stat.mtimeMs;
        const splitLines = rawText.split(/\r?\n/);

        // O último elemento pode ser uma linha incompleta ainda sem \n
        watcher.partialLine = splitLines.pop() || '';

        if (splitLines.length > 0) {
          onChunk({
            sourceId,
            filePath,
            lines: splitLines,
            timestamp: new Date().toISOString()
          });
        }
        watcher.readError = undefined;
      }
    } catch (err: any) {
      // Ignora pequenos erros transitórios de EBUSY no Windows durante escrita concorrente
      if (err.code !== 'EBUSY') {
        watcher.readError = err.message || 'Erro ao ler o arquivo';
        console.warn(`[LogWatcherService] Erro ao verificar delta de ${filePath}:`, err.message);
      }
    }
  }

  /**
   * Para o monitoramento de uma fonte de log.
   */
  public stopWatch(sourceId: string): boolean {
    const watcher = this.watchers.get(sourceId);
    if (!watcher) return false;

    if (watcher.timer) {
      clearInterval(watcher.timer);
      watcher.timer = null;
    }

    if (watcher.fsWatcher) {
      try {
        watcher.fsWatcher.close();
      } catch {
        // Ignora
      }
      watcher.fsWatcher = null;
    }

    this.watchers.delete(sourceId);
    return true;
  }

  /**
   * Para todos os monitoramentos ativos.
   */
  public stopAll(): void {
    for (const sourceId of this.watchers.keys()) {
      this.stopWatch(sourceId);
    }
  }

  /**
   * Limpa (zera) o arquivo de log no disco.
   */
  public async clearLogFile(filePath: string): Promise<boolean> {
    if (!filePath || !isLogFilePath(filePath) || !isReadableLogPath(filePath)) return false;

    try {
      if (fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, '', { flag: 'w' });

        // Ajusta watchers que apontam para este arquivo
        for (const watcher of this.watchers.values()) {
          if (path.resolve(watcher.filePath) === path.resolve(filePath)) {
            watcher.lastOffset = 0;
            this.resetText(watcher);
          }
        }
        return true;
      }
      return false;
    } catch (err) {
      console.error(`[LogWatcherService] Falha ao zerar arquivo ${filePath}:`, err);
      return false;
    }
  }
}
