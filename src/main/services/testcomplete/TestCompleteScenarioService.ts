import type {
  TestCompleteProjectListing,
  TestCompleteRouteItem,
  TestCompleteScenarioDetail,
  TestCompleteScenarioRef
} from '../../../shared/testCompleteProjectTypes';
import type { TestCompleteProjectFolder, TestCompleteSettings } from '../../../shared/testCompleteSettings';
import { isSafeLocalPath } from '../../utils/security';
import { TestCompleteProject, TestCompleteProjectError } from './project/TestCompleteProject';

/** Um roteiro maior que isso não é lido nem estudado de uma vez. */
export const MAX_ROUTE_SCENARIOS = 100;

const explain = (error: unknown): string =>
  error instanceof TestCompleteProjectError ? error.message : 'Não foi possível ler a pasta. Confira o acesso a ela.';

/** As pastas configuradas são as únicas que um projeto alcança, como num script compartilhado entre eles. */
export const allowedFolders = (settings: TestCompleteSettings): string[] => settings.projects.map((p) => p.folder).filter(isSafeLocalPath);

export function configuredProject(settings: TestCompleteSettings, projectId: string): TestCompleteProjectFolder {
  const configured = settings.projects.find((p) => p.id === projectId);
  if (!configured) throw new TestCompleteProjectError('Este projeto não está mais nas configurações.');
  return configured;
}

function detailOf(project: TestCompleteProject, { id, routine, folder }: TestCompleteProjectFolder, scenarioId: string): TestCompleteScenarioDetail {
  const scenario = project.scenarios.find((s) => s.id === scenarioId);
  if (!scenario) throw new TestCompleteProjectError('O cenário não está mais no plano de testes. Volte à lista.');
  if (scenario.problem) throw new TestCompleteProjectError(`Não dá para montar o passo a passo: ${scenario.problem}.`);
  return { projectId: id, scenario, routine, folder, connections: project.connections, result: project.readSteps(scenarioId) };
}

/** Lê os projetos configurados. Nada fica guardado entre um pedido e outro, para um `git pull` já aparecer. */
export class TestCompleteScenarioService {
  async list(settings: TestCompleteSettings): Promise<TestCompleteProjectListing[]> {
    const listings: TestCompleteProjectListing[] = [];
    for (const { id, routine, folder } of settings.projects) {
      try {
        const project = await TestCompleteProject.load(folder, allowedFolders(settings));
        listings.push({ id, routine, folder, problem: null, connections: project.connections, scenarios: project.scenarios, problems: project.problems });
      } catch (error) {
        listings.push({ id, routine, folder, problem: explain(error), connections: [], scenarios: [], problems: [] });
      }
    }
    return listings;
  }

  async read(settings: TestCompleteSettings, projectId: string, scenarioId: string): Promise<TestCompleteScenarioDetail> {
    const configured = configuredProject(settings, projectId);
    const project = await TestCompleteProject.load(configured.folder, allowedFolders(settings));
    return detailOf(project, configured, scenarioId);
  }

  /** Vários cenários na ordem pedida, lendo cada projeto uma vez só. A falha de um não derruba os outros. */
  async readRoute(settings: TestCompleteSettings, refs: readonly TestCompleteScenarioRef[]): Promise<TestCompleteRouteItem[]> {
    const projects = new Map<string, Promise<TestCompleteProject>>();
    const items: TestCompleteRouteItem[] = [];
    for (const ref of refs.slice(0, MAX_ROUTE_SCENARIOS)) {
      try {
        const configured = configuredProject(settings, ref.projectId);
        const loading = projects.get(ref.projectId) ?? TestCompleteProject.load(configured.folder, allowedFolders(settings));
        projects.set(ref.projectId, loading);
        items.push({ ref, detail: detailOf(await loading, configured, ref.scenarioId), error: null });
      } catch (error) {
        items.push({ ref, detail: null, error: explain(error) });
      }
    }
    return items;
  }
}
