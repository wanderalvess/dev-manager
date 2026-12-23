import fs from 'fs';
import path from 'path';
import type { TestCompleteConnection, TestCompletePlanScenario, TestCompleteProjectProblem } from '../../../../shared/testCompleteProjectTypes';
import type { TestCompleteScenarioSteps, TestCompleteTable } from '../../../../shared/testCompleteStepTypes';
import { hasUnknown } from '../../../../shared/testCompleteUnknown';
import { isInsideDir, isSafeLocalPath } from '../../../utils/security';
import type { ScriptLibrary } from '../script/scriptEvaluator';
import { readScenarioSteps } from '../script/scriptInterpreter';
import { indexScriptUnit } from '../script/scriptUnit';
import type { ScriptProcedure } from '../script/scriptUnit';
import { openXls, XlsError } from '../xls/xlsReader';
import type { XlsWorkbook } from '../xls/xlsReader';
import { decodeProjectText, readConnections, readScriptUnits, readTestPlan, workbookCandidates } from './projectFiles';
import type { TestPlanItem } from './projectFiles';

const MAX_TEXT_BYTES = 32 * 1024 * 1024;
const MAX_WORKBOOK_BYTES = 64 * 1024 * 1024;

/** A pasta não pode ser usada: a mensagem já diz ao usuário o motivo. */
export class TestCompleteProjectError extends Error {}

async function readText(file: string): Promise<string> {
  const { size } = await fs.promises.stat(file);
  if (size > MAX_TEXT_BYTES) throw new TestCompleteProjectError('arquivo grande demais');
  return decodeProjectText(await fs.promises.readFile(file));
}

const filesIn = async (dir: string, extension: string): Promise<string[]> =>
  (await fs.promises.readdir(dir).catch(() => [])).filter((name) => name.toLowerCase().endsWith(extension)).sort();

/** Arquivos `.sd` do projeto, com o identificador usado pelo plano de testes. */
async function findUnits(dir: string): Promise<{ key: string; file: string }[]> {
  const scriptDir = path.join(dir, 'Script');
  const listed = await readText(path.join(scriptDir, 'Script.tcScript')).then(readScriptUnits, () => []);
  if (listed.length > 0) return listed.map(({ key, file }) => ({ key, file: path.resolve(scriptDir, file.replace(/[\\/]+/g, path.sep)) }));
  return (await filesIn(scriptDir, '.sd')).map((name) => ({ key: '', file: path.join(scriptDir, name) }));
}

/** Projeto do TestComplete lido de uma pasta. Só leitura: nenhum arquivo dele é alterado. */
export class TestCompleteProject implements ScriptLibrary {
  readonly scenarios: TestCompletePlanScenario[];
  private readonly byName = new Map<string, ScriptProcedure[]>();
  private readonly units = new Set<string>();
  private readonly scripts = new Map<string, ScriptProcedure>();
  private readonly workbooks = new Map<string, XlsWorkbook | string>();
  private readonly tables = new Map<string, TestCompleteTable>();
  private readonly probed = new Set<string>();

  private constructor(
    readonly dir: string,
    private readonly allowedDirs: readonly string[],
    unitFiles: ReadonlyMap<string, string>,
    procedures: readonly ScriptProcedure[],
    plan: readonly TestPlanItem[],
    readonly connections: TestCompleteConnection[],
    readonly problems: TestCompleteProjectProblem[],
    private readonly sources: readonly string[]
  ) {
    for (const procedure of procedures) {
      this.units.add(procedure.unit.toLowerCase());
      const name = procedure.name.toLowerCase();
      this.byName.set(name, [...(this.byName.get(name) ?? []), procedure]);
    }
    const ids = new Map<string, number>();
    this.scenarios = plan.map((item) => this.toScenario(item, unitFiles.get(item.unitKey), ids));
  }

  /** `allowedDirs`: pastas escolhidas pela pessoa. Um script fora delas não é lido. */
  static async load(projectDir: string, allowedDirs: readonly string[] = []): Promise<TestCompleteProject> {
    if (!isSafeLocalPath(projectDir)) {
      throw new TestCompleteProjectError('O Hub não lê direto de pasta de rede (\\\\servidor). Use uma cópia do projeto nesta máquina.');
    }
    const dir = path.resolve(projectDir);
    const stats = await fs.promises.stat(dir).catch(() => null);
    if (!stats?.isDirectory()) throw new TestCompleteProjectError('A pasta não foi encontrada. Ela pode ter sido movida ou apagada.');
    const allowed = [dir, ...allowedDirs];
    const problems: TestCompleteProjectProblem[] = [];
    const note = (file: string, reason: string) => problems.push({ file: path.relative(dir, file) || file, reason });

    const unitFiles = new Map<string, string>();
    const procedures: ScriptProcedure[] = [];
    const units = await findUnits(dir);
    if (units.length === 0) {
      throw new TestCompleteProjectError('Nenhum script encontrado. Escolha a pasta do projeto, a que tem a subpasta Script.');
    }
    for (const { key, file } of units) {
      if (!allowed.some((base) => isInsideDir(file, base))) {
        note(file, 'fica fora das pastas escolhidas');
        continue;
      }
      try {
        procedures.push(...indexScriptUnit(file, await readText(file)));
        if (key) unitFiles.set(key, file);
      } catch (error) {
        note(file, error instanceof TestCompleteProjectError ? error.message : 'não foi possível ler o arquivo');
      }
    }
    const plan: TestPlanItem[] = [];
    const planFiles = await filesIn(dir, '.mds');
    if (planFiles.length === 0) note(dir, 'o projeto não tem plano de testes (.mds)');
    for (const name of planFiles) {
      try {
        plan.push(...readTestPlan(await readText(path.join(dir, name))));
      } catch {
        note(path.join(dir, name), 'não foi possível ler o plano de testes');
      }
    }
    const ini = path.join(dir, 'BD', 'BD.ini');
    const connections = await readText(ini).then(readConnections, () => []);
    const sources = [...units.map((u) => u.file), path.join(dir, 'Script', 'Script.tcScript'), ...planFiles.map((name) => path.join(dir, name)), ini];
    return new TestCompleteProject(dir, allowed, unitFiles, procedures, plan, connections, problems, sources);
  }

  /** Arquivos lidos ao abrir o projeto: se nenhum mudou, o que veio deles continua valendo. */
  sourceFiles(): readonly string[] {
    return this.sources;
  }

  /** Lugares em que as planilhas foram procuradas até agora, existindo ou não. */
  probedFiles(): string[] {
    return [...this.probed].sort();
  }

  /** Passo a passo de um cenário. As planilhas são lidas aqui, e só as que ele usa. */
  readSteps(scenarioId: string): TestCompleteScenarioSteps {
    const script = this.scripts.get(scenarioId);
    if (!script) throw new TestCompleteProjectError('Cenário não encontrado no projeto.');
    return readScenarioSteps(script, this);
  }

  hasUnit(unit: string): boolean {
    return this.units.has(unit.toLowerCase());
  }

  find(name: string, { unit, near }: { unit?: string; near?: string }): ScriptProcedure | null {
    const found = this.byName.get(name.toLowerCase()) ?? [];
    const inUnit = found.find((p) => p.unit.toLowerCase() === (unit ?? near)?.toLowerCase());
    return inUnit ?? (unit ? null : (found[0] ?? null));
  }

  relativeFile(file: string): string {
    return path.relative(this.dir, file);
  }

  openSheet(workbook: string, sheet: string): TestCompleteTable {
    const file = this.findWorkbook(workbook);
    const key = `${file ?? workbook}\0${sheet}`;
    let table = this.tables.get(key);
    if (!table) {
      const name = path.win32.basename(file ?? workbook);
      const content = hasUnknown(workbook + sheet) ? 'o nome só é definido quando a automação roda' : this.readTable(file, sheet);
      table = typeof content === 'string' ? { file: name, sheet, columns: [], rows: [], problem: content } : { file: name, sheet, ...content, problem: null };
      this.tables.set(key, table);
    }
    return table;
  }

  private findWorkbook(workbook: string): string | null {
    if (hasUnknown(workbook) || workbook.includes('\0')) return null;
    const candidates = workbookCandidates(this.dir, workbook).filter((file) => this.allowedDirs.some((base) => isInsideDir(file, base)));
    for (const file of candidates) this.probed.add(file);
    return candidates.find((file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile()) ?? null;
  }

  /** Valores da aba, ou o motivo de não dar para ler. */
  private readTable(file: string | null, sheet: string): Pick<TestCompleteTable, 'columns' | 'rows'> | string {
    if (!file) return 'arquivo não encontrado';
    const workbook = this.openWorkbook(file);
    if (typeof workbook === 'string') return workbook;
    try {
      const grid = workbook.readSheet(sheet);
      if (!grid) return `a aba não existe (abas: ${workbook.sheetNames.join(', ')})`;
      const [columns = [], ...rows] = grid;
      return { columns, rows: rows.filter((row) => row.some((value) => value !== '')) };
    } catch {
      return 'arquivo corrompido';
    }
  }

  private openWorkbook(file: string): XlsWorkbook | string {
    const known = this.workbooks.get(file);
    if (known !== undefined) return known;
    let workbook: XlsWorkbook | string;
    try {
      workbook = fs.statSync(file).size > MAX_WORKBOOK_BYTES ? 'arquivo grande demais' : openXls(fs.readFileSync(file));
    } catch (error) {
      workbook = error instanceof XlsError ? error.message : 'não foi possível ler o arquivo';
    }
    this.workbooks.set(file, workbook);
    return workbook;
  }

  private toScenario(item: TestPlanItem, unitFile: string | undefined, ids: Map<string, number>): TestCompletePlanScenario {
    const found = this.byName.get(item.procedure.toLowerCase()) ?? [];
    const listed = found.filter((p) => p.file === unitFile);
    const [script] = listed.length > 0 ? listed : found.length === 1 ? found : [];
    const base = [...item.folders, item.name, script?.unit ?? '', item.procedure].join(' › ');
    const repeated = (ids.get(base) ?? 0) + 1;
    ids.set(base, repeated);
    const id = repeated > 1 ? `${base} (${repeated})` : base;
    if (script) this.scripts.set(id, script);
    let problem: string | null = null;
    if (!script) problem = found.length === 0 ? 'o procedimento não está nos scripts lidos' : 'há mais de um procedimento com esse nome, e o plano não diz qual';
    return { id, name: item.name, folders: item.folders, enabled: item.enabled, unit: script?.unit ?? '', procedure: item.procedure, problem };
  }
}
