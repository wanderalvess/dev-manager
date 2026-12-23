import type { TestCompleteProjectListing, TestCompleteScenarioDetail } from '../../../shared/testCompleteProjectTypes';
import type { TestCompleteSettings } from '../../../shared/testCompleteSettings';
import { isSafeLocalPath } from '../../utils/security';
import { TestCompleteProject, TestCompleteProjectError } from './project/TestCompleteProject';

const explain = (error: unknown): string =>
  error instanceof TestCompleteProjectError ? error.message : 'Não foi possível ler a pasta. Confira o acesso a ela.';

/** As pastas configuradas são as únicas que um projeto alcança, como num script compartilhado entre eles. */
const load = (folder: string, settings: TestCompleteSettings) =>
  TestCompleteProject.load(folder, settings.projects.map((p) => p.folder).filter(isSafeLocalPath));

/** Lê os projetos configurados. Nada fica guardado entre um pedido e outro, para um `git pull` já aparecer. */
export class TestCompleteScenarioService {
  async list(settings: TestCompleteSettings): Promise<TestCompleteProjectListing[]> {
    const listings: TestCompleteProjectListing[] = [];
    for (const { id, routine, folder } of settings.projects) {
      try {
        const project = await load(folder, settings);
        listings.push({ id, routine, folder, problem: null, scenarios: project.scenarios, problems: project.problems });
      } catch (error) {
        listings.push({ id, routine, folder, problem: explain(error), scenarios: [], problems: [] });
      }
    }
    return listings;
  }

  async read(settings: TestCompleteSettings, projectId: string, scenarioId: string): Promise<TestCompleteScenarioDetail> {
    const configured = settings.projects.find((p) => p.id === projectId);
    if (!configured) throw new TestCompleteProjectError('Este projeto não está mais nas configurações.');
    const project = await load(configured.folder, settings);
    const scenario = project.scenarios.find((s) => s.id === scenarioId);
    if (!scenario) throw new TestCompleteProjectError('O cenário não está mais no plano de testes. Volte à lista.');
    if (scenario.problem) throw new TestCompleteProjectError(`Não dá para montar o passo a passo: ${scenario.problem}.`);
    return { scenario, routine: configured.routine, folder: configured.folder, connections: project.connections, result: project.readSteps(scenarioId) };
  }
}
