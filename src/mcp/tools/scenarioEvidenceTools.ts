import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ScenarioEvidenceService } from '../../main/services/ScenarioEvidenceService';

interface ScenarioEvidenceToolDeps {
  scenarioEvidenceService: Pick<ScenarioEvidenceService, 'saveRunAsEvidence' | 'saveRunsAsCombinedEvidence'>;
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
        'Cria sessão(ões) na tela Evidências e na pasta evidencias a partir de execuções já salvas da Validação de API. Informe executionId (um) ou executionIds (vários), com o id de qa_list_scenario_runs ou o requestId de qa_run_api_scenario. Com várias execuções, ESCOLHA o modo: "single" = UMA evidência com todas as execuções (um passo e uma prova por execução); "separate" = uma evidência por execução (padrão). Se o usuário não disse qual prefere, pergunte antes. A chamada é explícita e idempotente. Issue, tipo, responsável e versão são opcionais; o tipo padrão é dev. title só vale no modo single; nesse modo, com várias execuções, o último passo é uma tabela-resumo (summaryColumns acrescenta colunas como Pedido ou NUMLOTE). saveJson=true grava entrada/saída em .json.',
      inputSchema: {
        executionId: z.string().min(1).optional().describe('ID do histórico ou requestId de uma execução da API'),
        executionIds: z.array(z.string().min(1)).min(1).optional().describe('Vários IDs/requestIds de execuções da API'),
        mode: z.enum(['single', 'separate']).optional().describe('single = uma evidência única com todas as execuções; separate = uma evidência por execução (padrão)'),
        title: z.string().optional().describe('Título da evidência única (modo single); padrão: nome do cenário ou "Validação de API (N execuções)"'),
        saveJson: z.boolean().optional().describe('Também grava a entrada (requisição) e a saída (resposta) de cada execução como arquivos .json na pasta da evidência, para anexar; padrão false'),
        issueKey: z.string().optional().describe('Número da issue Jira; sem ele, a pasta será sem-tarefa'),
        kind: z.enum(['dev', 'qa']).optional().describe('Tipo da evidência; padrão dev'),
        responsible: z.string().optional().describe('Nome do responsável'),
        version: z.string().optional().describe('Versão para preencher Ambiente/versão'),
        summary: z.boolean().optional().describe('Modo single com várias execuções: acrescenta o passo final "Resumo dos cenários" com a tabela (#, cenário, HTTP, regras, colunas extras, veredito); padrão true'),
        summaryColumns: z
          .array(z.object({ label: z.string().min(1), path: z.string().min(1) }))
          .optional()
          .describe('Colunas extras da tabela-resumo. path = campo do JSON da resposta ("data.numeroPedido") ou "rule:<trecho do rótulo da regra>" para usar o valor obtido da regra (ex.: {"label":"NUMLOTE","path":"rule:NUMLOTE"})')
      }
    },
    async ({ executionId, executionIds, mode, title, saveJson, issueKey, kind, responsible, version, summary, summaryColumns }) => {
      try {
        const ids = [...(executionIds ?? []), ...(executionId ? [executionId] : [])];
        if (!ids.length) return failTool('Informe executionId ou executionIds.');
        const metadata = { issueKey, kind, responsible, version, saveJson, summary, summaryColumns };
        if (ids.length === 1 && !executionIds) {
          return reply(await scenarioEvidenceService.saveRunAsEvidence(ids[0], metadata));
        }
        if (mode === 'single') {
          const evidence = await scenarioEvidenceService.saveRunsAsCombinedEvidence(ids, { ...metadata, title });
          return reply({ mode, evidences: [evidence] });
        }
        const evidences = [];
        for (const id of ids) evidences.push(await scenarioEvidenceService.saveRunAsEvidence(id, metadata));
        return reply({ mode: 'separate', evidences });
      } catch (cause) {
        return failTool(cause instanceof Error ? cause.message : String(cause));
      }
    }
  );
}
