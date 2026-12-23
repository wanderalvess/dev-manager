import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { countByStatus } from '../../../shared/testCompleteAnalysis';
import type { TestCompleteRecent, TestCompleteResult } from '../../../shared/testCompleteTypes';
import { PARTIAL_SUFFIX, writeWhole } from './writeWhole';

export const MAX_RECENT_RESULTS = 20;
/** Muda junto com o formato de `TestCompleteRun`: um resultado de formato antigo sai da lista em vez de quebrar a tela. */
const FORMAT = 1;
const RESULT_FILE = /^([0-9a-f]{32})\.json$/;

interface StoredResult extends TestCompleteResult {
  format: number;
  savedAt: number;
}

function isStoredResult(value: unknown): value is StoredResult {
  const stored = value as StoredResult | null;
  return (
    stored?.format === FORMAT &&
    typeof stored.savedAt === 'number' &&
    Array.isArray(stored.runs) &&
    stored.runs.length > 0 &&
    stored.runs.every((run) => Array.isArray(run?.scenarios)) &&
    Array.isArray(stored.logs) &&
    stored.logs.length === stored.runs.length &&
    stored.logs.every((log) => typeof log?.filePath === 'string')
  );
}

/** Os mesmos logs analisados de novo ocupam o mesmo lugar na lista; um log novo com nome repetido, não. */
function idOf({ runs, logs }: TestCompleteResult): string {
  const key = runs.map((run, i) => [logs[i].filePath.toLowerCase(), run.startedAt]);
  return crypto.createHash('sha256').update(JSON.stringify(key)).digest('hex').slice(0, 32);
}

function summarize(id: string, { runs, savedAt }: StoredResult): TestCompleteRecent {
  const last = runs[runs.length - 1];
  const { passed, total } = countByStatus(last.scenarios);
  return { id, savedAt, suite: last.suite, runs: runs.length, startedAt: last.startedAt, passed, total };
}

/** Comparações recentes: um JSON por resultado na pasta de dados. O `.mht` não é copiado. */
export class TestCompleteRecentStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly dir: string,
    private readonly now: () => number = Date.now,
    private readonly max: number = MAX_RECENT_RESULTS
  ) {}

  save(result: TestCompleteResult): Promise<void> {
    return this.inOrder(async () => {
      await fs.promises.mkdir(this.dir, { recursive: true });
      const stored: StoredResult = { format: FORMAT, savedAt: this.now(), runs: result.runs, logs: result.logs };
      await writeWhole(this.fileOf(idOf(result)), JSON.stringify(stored));
      const old = (await this.readSummaries()).slice(this.max);
      await Promise.all(old.map(({ id }) => fs.promises.rm(this.fileOf(id), { force: true })));
    });
  }

  /** Mais recentes primeiro. */
  list(): Promise<TestCompleteRecent[]> {
    return this.inOrder(() => this.readSummaries());
  }

  /** Uma operação por vez: ler a lista no meio de uma gravação lenta deixaria o último resultado de fora. */
  private inOrder<T>(action: () => Promise<T>): Promise<T> {
    const next = this.queue.then(action);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async readSummaries(): Promise<TestCompleteRecent[]> {
    const found: TestCompleteRecent[] = [];
    for (const name of await this.fileNames()) {
      const id = RESULT_FILE.exec(name)?.[1];
      const stored = id && (await this.read(id));
      if (stored) found.push(summarize(id, stored));
    }
    return found.sort((a, b) => b.savedAt - a.savedAt);
  }

  /** null quando o resultado não está mais guardado. */
  async get(id: string): Promise<TestCompleteResult | null> {
    if (!RESULT_FILE.test(`${id}.json`)) return null;
    const stored = await this.read(id);
    return stored && { runs: stored.runs, logs: stored.logs };
  }

  /** Apaga também o que a lista não mostra, como um arquivo corrompido: ele pode ter dados do log. */
  clear(): Promise<void> {
    return this.inOrder(async () => {
      const names = (await this.fileNames()).filter((name) => RESULT_FILE.test(name.replace(PARTIAL_SUFFIX, '')));
      await Promise.all(names.map((name) => fs.promises.rm(path.join(this.dir, name), { force: true })));
    });
  }

  private fileOf(id: string): string {
    return path.join(this.dir, `${id}.json`);
  }

  private async read(id: string): Promise<StoredResult | null> {
    try {
      const parsed: unknown = JSON.parse(await fs.promises.readFile(this.fileOf(id), 'utf-8'));
      return isStoredResult(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  private async fileNames(): Promise<string[]> {
    try {
      return await fs.promises.readdir(this.dir);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw err;
    }
  }
}
