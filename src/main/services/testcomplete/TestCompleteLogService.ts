import fs from 'fs';
import path from 'path';
import { sortRunsByStart } from '../../../shared/testCompleteCompare';
import type { TestCompleteLogCheck, TestCompleteReadProgress, TestCompleteResult, TestCompleteRun } from '../../../shared/testCompleteTypes';
import { isSafeLocalPath } from '../../utils/security';
import { checkLogFile, readTestCompleteLog, TestCompleteLogError } from './testCompleteLogReader';

/** Uma execução ocupa poucos MB depois de lida; o limite só evita guardar o dia inteiro de trabalho. */
const MAX_CACHED_RUNS = 10;
/** Um log grande tem mais de cem blocos; avisar em cada um enche a fila da tela, e o progresso chega depois do resultado. */
const PROGRESS_INTERVAL_MS = 150;

interface CachedRun {
  mtimeMs: number;
  size: number;
  run: TestCompleteRun;
}

/** Caminho de rede é recusado antes de qualquer acesso: só consultar o arquivo já abriria conexão com o servidor. */
const statLocal = (target: string) => (isSafeLocalPath(target) ? fs.promises.stat(target).catch(() => null) : Promise.resolve(null));

/** Lê os logs escolhidos na tela e guarda o resultado em memória, para a análise não ler de novo o que a lista já leu. */
export class TestCompleteLogService {
  private readonly cache = new Map<string, CachedRun>();

  constructor(private readonly readLog: typeof readTestCompleteLog = readTestCompleteLog) {}

  /** Troca cada pasta pelos `.mht` que estão direto nela; os arquivos passam como vieram. */
  async expandPaths(paths: readonly string[]): Promise<string[]> {
    const found: string[] = [];
    for (const item of paths) {
      const stats = await statLocal(item);
      if (!stats?.isDirectory()) {
        found.push(item);
        continue;
      }
      const names = await fs.promises.readdir(item).catch(() => [] as string[]);
      const logs = names.filter((name) => /\.mht(ml)?$/i.test(name)).sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
      found.push(...logs.map((name) => path.join(item, name)));
    }
    return [...new Set(found)];
  }

  /** Confere um arquivo para a lista. Problema no arquivo volta na resposta, para não interromper os outros. */
  async inspect(filePath: string, onProgress?: (progress: TestCompleteReadProgress) => void): Promise<TestCompleteLogCheck> {
    const stats = await statLocal(filePath);
    const check = { filePath, fileName: path.basename(filePath), sizeBytes: stats?.size ?? 0 };
    try {
      const { run } = await this.load(filePath, onProgress);
      const { suite, startedAt, machine, scenarios } = run;
      return { ...check, log: { suite, startedAt, machine, scenarios: scenarios.length }, problem: null };
    } catch (err) {
      return { ...check, log: null, problem: describeProblem(err) };
    }
  }

  /** Execuções dos arquivos, da mais antiga para a mais nova. */
  async analyze(filePaths: readonly string[]): Promise<TestCompleteResult> {
    if (filePaths.length === 0) throw new Error('Escolha ao menos um log do TestComplete.');
    const logs = new Map<TestCompleteRun, TestCompleteResult['logs'][number]>();
    for (const filePath of filePaths) {
      try {
        const { run, size } = await this.load(filePath);
        logs.set(run, { filePath, sizeBytes: size, problem: null });
      } catch (err) {
        throw new Error(`${path.basename(filePath)}: ${describeProblem(err)}`);
      }
    }
    const runs = sortRunsByStart([...logs.keys()]);
    return { runs, logs: runs.flatMap((run) => logs.get(run) ?? []) };
  }

  private async load(filePath: string, onProgress?: (progress: TestCompleteReadProgress) => void): Promise<CachedRun> {
    const stats = await statLocal(filePath);
    const cached = this.cache.get(filePath);
    if (stats && cached && cached.mtimeMs === stats.mtimeMs && cached.size === stats.size) return cached;
    this.cache.delete(filePath);
    let notifiedAt = 0;
    const run = await this.readLog(filePath, {
      onProgress: (readBytes, totalBytes) => {
        if (Date.now() - notifiedAt < PROGRESS_INTERVAL_MS) return;
        notifiedAt = Date.now();
        onProgress?.({ filePath, readBytes, totalBytes });
      }
    });
    const loaded = { mtimeMs: stats?.mtimeMs ?? 0, size: stats?.size ?? 0, run };
    if (stats) this.cache.set(filePath, loaded);
    if (this.cache.size > MAX_CACHED_RUNS) this.cache.delete([...this.cache.keys()][0]);
    return loaded;
  }
}

/** Por que o log de um resultado guardado não abre mais; null quando ele continua no lugar. */
export async function findLogProblem(filePath: string, sizeBytes: number): Promise<string | null> {
  try {
    const stats = await checkLogFile(filePath);
    return stats.size === sizeBytes ? null : 'O arquivo que está neste lugar não é mais o desta análise.';
  } catch (err) {
    return describeProblem(err);
  }
}

export function describeProblem(err: unknown): string {
  if (err instanceof TestCompleteLogError) return err.message;
  const code = (err as NodeJS.ErrnoException | null)?.code;
  if (code === 'EACCES' || code === 'EPERM' || code === 'EBUSY') {
    return 'O Windows não deixou abrir o arquivo. Feche o programa que o está usando ou copie o log para outra pasta.';
  }
  return `Não foi possível ler o arquivo: ${err instanceof Error ? err.message : String(err)}`;
}
