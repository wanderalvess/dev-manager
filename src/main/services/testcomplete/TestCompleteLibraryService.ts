import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { TestCompleteLibraryEntry } from '../../../shared/testCompleteProjectTypes';
import type { TestCompleteSettings } from '../../../shared/testCompleteSettings';
import { summarizeSteps } from '../../../shared/testCompleteStepSummary';
import { TestCompleteProject } from './project/TestCompleteProject';
import { allowedFolders, configuredProject } from './TestCompleteScenarioService';
import { writeWhole } from './writeWhole';

/** Muda junto com o formato do resumo ou o jeito de lê-lo. */
const FORMAT = 1;
/** Tempo de leitura seguido antes de devolver a vez: a janela do aplicativo continua respondendo. */
const SLICE_MS = 20;

interface StoredProject {
  sources: string;
  probed: { files: string[]; stamp: string };
  entries: Record<string, TestCompleteLibraryEntry>;
}

type Stored = Record<string, StoredProject>;

const yieldToWindow = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** Muda quando um dos arquivos é criado, alterado ou apagado. */
async function stampOf(files: readonly string[], salt: string): Promise<string> {
  const lines = await Promise.all(
    files.map((file) =>
      fs.promises.stat(file).then(
        (s) => `${file}|${s.mtimeMs}|${s.size}`,
        () => `${file}|`
      )
    )
  );
  return crypto.createHash('sha256').update([salt, ...lines].join('\n')).digest('hex');
}

function entryOf(project: TestCompleteProject, scenarioId: string): TestCompleteLibraryEntry {
  try {
    const result = project.readSteps(scenarioId);
    const errors = result.tables.filter((t) => t.problem).map((t) => `${t.file}, aba ${t.sheet}: ${t.problem}`);
    return { ...summarizeSteps(result), errors: [...new Set(errors)] };
  } catch {
    const empty = { steps: 0, screenSteps: 0, checkedTables: [], tables: [], changesData: false, connections: [], workbooks: [], gaps: 0 };
    return { ...empty, errors: ['o Hub não conseguiu montar o passo a passo'] };
  }
}

/** Resumo de cada cenário, guardado num arquivo próprio e refeito só quando os arquivos do projeto mudam. */
export class TestCompleteLibraryService {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly file: string,
    private readonly version: string,
    private readonly pause: () => Promise<void> = yieldToWindow
  ) {}

  /** Um projeto por vez, para duas leituras não gravarem o arquivo ao mesmo tempo. */
  read(settings: TestCompleteSettings, projectId: string): Promise<Record<string, TestCompleteLibraryEntry>> {
    const run = this.queue.then(() => this.readNow(settings, projectId));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async readNow(settings: TestCompleteSettings, projectId: string): Promise<Record<string, TestCompleteLibraryEntry>> {
    const allowed = allowedFolders(settings);
    const project = await TestCompleteProject.load(configuredProject(settings, projectId).folder, allowed);
    const key = project.dir.toLowerCase();
    const salt = [FORMAT, this.version, ...allowed].join('|');
    const stored = await this.load();
    const sources = await stampOf(project.sourceFiles(), salt);
    const known = stored[key];
    if (known?.sources === sources && known.probed.stamp === (await stampOf(known.probed.files, salt))) return known.entries;

    const entries: Record<string, TestCompleteLibraryEntry> = {};
    let since = Date.now();
    for (const scenario of project.scenarios) {
      if (scenario.problem) continue;
      entries[scenario.id] = entryOf(project, scenario.id);
      if (Date.now() - since >= SLICE_MS) {
        await this.pause();
        since = Date.now();
      }
    }
    const files = project.probedFiles();
    const kept = new Set(allowed.map((folder) => path.resolve(folder).toLowerCase()));
    const next: Stored = Object.fromEntries(Object.entries(stored).filter(([folder]) => kept.has(folder)));
    next[key] = { sources, probed: { files, stamp: await stampOf(files, salt) }, entries };
    await this.save(next);
    return entries;
  }

  private async load(): Promise<Stored> {
    try {
      const parsed: unknown = JSON.parse(await fs.promises.readFile(this.file, 'utf-8'));
      return parsed && typeof parsed === 'object' ? (parsed as Stored) : {};
    } catch {
      return {};
    }
  }

  /** O arquivo é só um atalho: se não der para gravar, a próxima abertura lê tudo de novo. */
  private async save(stored: Stored): Promise<void> {
    try {
      await fs.promises.mkdir(path.dirname(this.file), { recursive: true });
      await writeWhole(this.file, JSON.stringify(stored));
    } catch {
      // sem o atalho, a biblioteca continua funcionando
    }
  }
}
