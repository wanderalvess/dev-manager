import fs from 'fs';
import path from 'path';
import { ISSUE_RUN_STAGES, isValidIssueRunId, type IssueRun, type IssueRunCase, type IssueRunListItem, type IssueRunStage } from '../../../shared/issueRun';
import { writeUserFileSync } from '../../utils/atomicWrite';

const pad = (n: number) => String(n).padStart(2, '0');

const stampOf = (d: Date): string =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

const emptyDestination = () => ({ status: 'idle' as const, cases: [] });

/** Garante o formato mesmo de um arquivo editado à mão ou de uma versão anterior: o resto do código não confere de novo. */
function normalize(raw: unknown): IssueRun | null {
  const r = (raw ?? {}) as Partial<IssueRun>;
  if (!isValidIssueRunId(r.id) || typeof r.issueKey !== 'string') return null;
  const stage: IssueRunStage = ISSUE_RUN_STAGES.includes(r.stage as IssueRunStage) ? (r.stage as IssueRunStage) : 'issue';
  const cases = (Array.isArray(r.cases) ? r.cases : []).filter((c): c is IssueRunCase => !!c && typeof c.key === 'string');
  return {
    ...r,
    id: r.id,
    issueKey: r.issueKey,
    stage,
    cases,
    zephyr: { ...emptyDestination(), ...(r.zephyr ?? {}), cases: Array.isArray(r.zephyr?.cases) ? r.zephyr.cases : [] },
    jira: { status: 'idle', attached: [], ...(r.jira ?? {}) },
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date(0).toISOString(),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date(0).toISOString()
  } as IssueRun;
}

/** Um arquivo JSON por fluxo, ao lado das evidências. Só o processo principal grava. */
export class IssueRunStore {
  constructor(
    private readonly rootDir: string,
    private readonly now: () => Date = () => new Date()
  ) {}

  private fileOf(id: string): string {
    if (!isValidIssueRunId(id)) throw new Error('Fluxo inválido.');
    return path.join(this.rootDir, `${id}.json`);
  }

  create(issueKey: string): IssueRun {
    fs.mkdirSync(this.rootDir, { recursive: true });
    let now = this.now();
    let id = `${issueKey}__${stampOf(now)}`;
    // Dois fluxos da mesma issue no mesmo segundo não podem dividir o arquivo.
    while (fs.existsSync(this.fileOf(id))) {
      now = new Date(now.getTime() + 1000);
      id = `${issueKey}__${stampOf(now)}`;
    }
    const iso = now.toISOString();
    const run: IssueRun = { id, issueKey, stage: 'issue', cases: [], zephyr: emptyDestination(), jira: { status: 'idle', attached: [] }, createdAt: iso, updatedAt: iso };
    writeUserFileSync(this.fileOf(id), JSON.stringify(run, null, 2), 'o fluxo da issue');
    return run;
  }

  get(id: string): IssueRun {
    const file = this.fileOf(id);
    if (!fs.existsSync(file)) throw new Error('Fluxo não encontrado.');
    const run = normalize(JSON.parse(fs.readFileSync(file, 'utf-8')));
    if (!run) throw new Error('O arquivo do fluxo está inválido.');
    return run;
  }

  save(run: IssueRun): IssueRun {
    const file = this.fileOf(run.id);
    fs.mkdirSync(this.rootDir, { recursive: true });
    const saved = { ...run, updatedAt: this.now().toISOString() };
    writeUserFileSync(file, JSON.stringify(saved, null, 2), 'o fluxo da issue');
    return saved;
  }

  delete(id: string): void {
    fs.rmSync(this.fileOf(id), { force: true });
  }

  /** Do mais recente para o mais antigo; arquivo ilegível é ignorado em vez de quebrar a lista. */
  list(): IssueRunListItem[] {
    if (!fs.existsSync(this.rootDir)) return [];
    const items: IssueRunListItem[] = [];
    for (const name of fs.readdirSync(this.rootDir)) {
      if (!name.endsWith('.json')) continue;
      try {
        const run = this.get(name.slice(0, -'.json'.length));
        items.push({
          id: run.id,
          issueKey: run.issueKey,
          issueSummary: run.issueSummary,
          stage: run.stage,
          casesCount: run.cases.length,
          selectedCount: run.cases.filter((c) => c.selected).length,
          updatedAt: run.updatedAt,
          zephyr: run.zephyr.status,
          jira: run.jira.status
        });
      } catch {
        /* arquivo de outro programa ou corrompido */
      }
    }
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}
