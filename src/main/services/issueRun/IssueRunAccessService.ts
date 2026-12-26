import type { AppSettings, AzurePipelineTarget } from '../../../shared/types';
import type { IssueRunAccessCheck } from '../../../shared/issueRunAccess';
import { buildJiraAuthorization, resolveJiraSources } from '../../../shared/integrationCredentials';
import { describeJiraError, pickJiraSource } from '../../../shared/jiraToday';
import { resolveZephyrAccess } from '../../../shared/zephyrAccess';
import { DEFAULT_AZURE_ROUTINES_ORG, DEFAULT_AZURE_ROUTINES_PROJECT } from '../../utils/azureRoutineUtils';
import { isSafeUrl } from '../../utils/security';

const JIRA_TIMEOUT_MS = 15_000;
/** Qualquer nome serve: a busca responde com sucesso mesmo sem achar, o que já prova o PAT, a organização e o projeto. */
const AZURE_PROBE_PIPELINE = 'PCSIS132';

export interface IssueRunAccessDeps {
  getSettings: () => AppSettings;
  fetchImpl: typeof fetch;
  readZephyrCases: (issueKey: string) => Promise<unknown>;
  findAzurePipeline: (target: AzurePipelineTarget, name: string) => Promise<{ success: boolean; error?: string }>;
}

const errText = (e: unknown): string => (e instanceof Error && e.message ? e.message : String(e));

/** Só leitura, e nunca lança: cada acesso vira uma linha na tela. */
export class IssueRunAccessService {
  constructor(private readonly deps: IssueRunAccessDeps) {}

  check(issueKey: string): Promise<IssueRunAccessCheck[]> {
    return Promise.all([this.jira(), this.zephyr(issueKey), this.azure()]);
  }

  private async jira(): Promise<IssueRunAccessCheck> {
    const source = pickJiraSource(resolveJiraSources(this.deps.getSettings()));
    if (!source) return { id: 'jira', status: 'missing', message: 'Cadastre o token do Jira em Configurações › Integrações & Tokens.' };
    const fail = (message: string): IssueRunAccessCheck => ({ id: 'jira', status: 'fail', message });
    const baseUrl = source.baseUrl.trim().replace(/\/+$/, '');
    if (!isSafeUrl(baseUrl)) return fail('URL do Jira inválida.');
    try {
      const res = await this.deps.fetchImpl(`${baseUrl}/rest/api/2/myself`, {
        headers: { Authorization: buildJiraAuthorization(source.authToken), Accept: 'application/json' },
        signal: AbortSignal.timeout(JIRA_TIMEOUT_MS)
      });
      if (res.status === 401) return fail('O Jira recusou o token (HTTP 401). Atualize em Configurações › Integrações & Tokens.');
      if (!res.ok) return fail(`O Jira respondeu HTTP ${res.status}.`);
      // Página de login ou de bloqueio também vem com 200: só o JSON com o usuário prova o acesso.
      const me = (await res.json().catch(() => null)) as { displayName?: unknown; name?: unknown } | null;
      const who = [me?.displayName, me?.name].find((v): v is string => typeof v === 'string' && !!v.trim());
      if (!who) return fail('O Jira respondeu algo que não é o seu usuário. Confira a URL e o token.');
      return { id: 'jira', status: 'ok', message: `Conectado como ${who}.` };
    } catch (e) {
      return fail(describeJiraError(e));
    }
  }

  private async zephyr(issueKey: string): Promise<IssueRunAccessCheck> {
    if (!resolveZephyrAccess(this.deps.getSettings())) {
      return { id: 'zephyr', status: 'missing', message: 'Preencha a URL e o token do Zephyr em Configurações › Integrações & Tokens.' };
    }
    try {
      await this.deps.readZephyrCases(issueKey);
      return { id: 'zephyr', status: 'ok', message: 'Leitura de casos liberada.' };
    } catch (e) {
      return { id: 'zephyr', status: 'fail', message: errText(e) };
    }
  }

  private async azure(): Promise<IssueRunAccessCheck> {
    const settings = this.deps.getSettings();
    if (!settings.azureDevOpsToken) {
      return { id: 'azure', status: 'missing', message: 'Sem o PAT, a etapa Versão não baixa a rotina. Cadastre em Configurações › Git & Azure DevOps.' };
    }
    const target = {
      org: (settings.azureRoutinesOrg || '').trim() || DEFAULT_AZURE_ROUTINES_ORG,
      project: (settings.azureRoutinesProject || '').trim() || DEFAULT_AZURE_ROUTINES_PROJECT
    };
    try {
      const res = await this.deps.findAzurePipeline(target, AZURE_PROBE_PIPELINE);
      return res.success
        ? { id: 'azure', status: 'ok', message: 'PAT aceito para ler as builds.' }
        : { id: 'azure', status: 'fail', message: res.error || 'Falha ao consultar o Azure DevOps.' };
    } catch (e) {
      return { id: 'azure', status: 'fail', message: errText(e) };
    }
  }
}
