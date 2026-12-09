import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ScenarioEvidenceService } from '../../main/services/ScenarioEvidenceService';

interface ScenarioEvidenceToolDeps {
  scenarioEvidenceService: Pick<ScenarioEvidenceService, 'saveRunAsEvidence'>;
  ok: (data: unknown) => unknown;
  fail: (message: string) => unknown;
}

/** Materializa uma execução do histórico da Validação de API na área Evidências do Hub. */
export function registerScenarioEvidenceTools(
  server: McpServer,
  { scenarioEvidenceService, ok, fail }: ScenarioEvidenceToolDeps
): void {
  const reply = ok as (data: unknown) => never;
  const failTool = fail as (message: string) => never;
  server.registerTool(
    'qa_save_scenario_run_as_evidence',
    {
      title: 'Salvar execução da API como evidência',
      description:
        'Cria uma sessão na tela Evidências e na pasta evidencias a partir de uma execução já salva da Validação de API. Informe o id de qa_list_scenario_runs ou o requestId de qa_run_api_scenario. A chamada é explícita e idempotente: repetir a mesma execução devolve a sessão existente. Issue, tipo, responsável e versão são opcionais; o tipo padrão é dev.',
      inputSchema: {
        executionId: z.string().min(1).describe('ID do histórico ou requestId da execução da API'),
        issueKey: z.string().optional().describe('Número da issue Jira; sem ele, a pasta será sem-tarefa'),
        kind: z.enum(['dev', 'qa']).optional().describe('Tipo da evidência; padrão dev'),
        responsible: z.string().optional().describe('Nome do responsável'),
        version: z.string().optional().describe('Versão para preencher Ambiente/versão')
      }
    },
    async ({ executionId, issueKey, kind, responsible, version }) => {
      try {
        const result = await scenarioEvidenceService.saveRunAsEvidence(executionId, {
          issueKey,
          kind,
          responsible,
          version
        });
        return reply(result);
      } catch (cause) {
        return failTool(cause instanceof Error ? cause.message : String(cause));
      }
    }
  );
}
