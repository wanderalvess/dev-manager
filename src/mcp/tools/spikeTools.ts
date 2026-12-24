import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { EvidenceService } from '../../main/services/EvidenceService';
import { maskSecretHeaders } from '../../shared/evidenceTypes';
import { SPIKE_ANSWER_STATUSES, SPIKE_NEXT_STEP_KINDS, SPIKE_PROOFS, SPIKE_TEXT_SECTION_IDS, SPIKE_VERDICTS, type SpikeTextSectionId } from '../../shared/spikeDocument';
import type { SpikeView } from '../../shared/spikeView';

interface SpikeToolDeps {
  evidenceService: Pick<EvidenceService, 'addStep' | 'addBlock' | 'getSessionDir' | 'spike'>;
  /**
   * Sem máscara de dados pessoais de propósito: `spike_update` troca listas inteiras, então um texto mascarado na
   * leitura voltaria mascarado para o documento. Daqui só sai o que a pessoa ou o assistente escreveu nele.
   */
  ok: (data: unknown) => unknown;
  fail: (message: string) => unknown;
}

const sessionId = z.string().min(1).describe('Id do Spike (sessionId de spike_list ou spike_create)');
const itemId = z.string().max(80).optional().describe('Mantenha o id ao reenviar um item que já existe');
const textSection = z.string().max(40000).optional();

/** Campos do documento. Todos opcionais: só o que vier é alterado. */
export const spikeDocumentShape = {
  title: z.string().max(300).optional(),
  author: z.string().max(120).optional(),
  hoursPlanned: z.number().min(0).optional(),
  hoursSpent: z.number().min(0).optional(),
  verdict: z.enum(SPIKE_VERDICTS).optional().describe('viable, viable_with_caveats, not_viable, blocked ou unproven (ainda não comprovado)'),
  headline: z.string().max(500).optional().describe('A conclusão em uma frase, em linguagem de negócio'),
  questions: z
    .array(z.object({ id: itemId, text: z.string().min(1), status: z.enum(SPIKE_ANSWER_STATUSES).optional(), answer: z.string().optional() }))
    .optional()
    .describe('Dúvidas que a issue pediu para responder. Pode não haver. Dê um id curto (q1, q2) para ligar aos achados'),
  decisions: z.array(z.object({ id: itemId, who: z.string(), text: z.string().min(1) })).optional().describe('O que precisa de decisão e de quem (PO, SME)'),
  sections: z
    .object(Object.fromEntries(SPIKE_TEXT_SECTION_IDS.map((id) => [id, textSection])) as Record<SpikeTextSectionId, typeof textSection>)
    .strict()
    .optional()
    .describe('Seções de texto: context, done (o que foi feito, ambiente e alterações para testar), limitations, repeat, comparison, glossary. São mescladas: enviar uma não apaga as outras. Aceita lista "- ", "### subtítulo", tabela com | e bloco ```'),
  findings: z
    .array(
      z.object({
        id: itemId,
        title: z.string().min(1),
        found: z.string().min(1),
        impact: z.string().optional().describe('Impacto para o negócio'),
        recommendation: z.string().optional(),
        decider: z.string().optional(),
        proof: z.enum(SPIKE_PROOFS).describe('proven = visto na API E no banco (exige stepIds); api_only; code = leitura de código; previous_test = teste anterior; unverified'),
        questionId: z.string().optional().describe('Id da dúvida que este achado responde'),
        stepIds: z.array(z.string()).optional().describe('Ids dos passos de evidência (steps[].id)')
      })
    )
    .optional(),
  risks: z.array(z.object({ id: itemId, risk: z.string().min(1), effect: z.string().optional(), mitigation: z.string().optional() })).optional(),
  nextSteps: z.array(z.object({ id: itemId, text: z.string().min(1), kind: z.enum(SPIKE_NEXT_STEP_KINDS) })).optional().describe('conclude = conclui o Spike; issue = deve virar issue própria'),
  excludedStepIds: z.array(z.string()).optional().describe('Passos da sessão que ficam fora do documento'),
  attachments: z.array(z.string()).optional().describe('Nomes de arquivos que já estão na pasta do Spike (folder) e vão como anexo')
};

type SpikePatch = z.infer<z.ZodObject<typeof spikeDocumentShape>>;

/** Ligação errada some calada na limpeza da entrada; aqui o assistente precisa saber para corrigir. */
export function spikeLinkErrors(view: SpikeView, patch: SpikePatch): string[] {
  const steps = new Set(view.steps.map((s) => s.id));
  const questions = new Set((patch.questions ?? view.doc.questions).map((q) => q.id).filter(Boolean));
  const files = new Set(view.folderFiles);
  const errors: string[] = [];
  for (const f of patch.findings ?? []) {
    if (f.questionId && !questions.has(f.questionId)) errors.push(`Achado "${f.title}": a dúvida "${f.questionId}" não existe.`);
    for (const id of f.stepIds ?? []) if (!steps.has(id)) errors.push(`Achado "${f.title}": o passo de evidência "${id}" não existe.`);
  }
  for (const id of patch.excludedStepIds ?? []) if (!steps.has(id)) errors.push(`excludedStepIds: o passo "${id}" não existe.`);
  for (const name of patch.attachments ?? []) if (!files.has(name) && !view.doc.attachments.includes(name)) errors.push(`Anexo "${name}" não está na pasta do Spike.`);
  return errors;
}

/** Documento de Spike pelo assistente: monta o rascunho. O PDF e a publicação no Jira ficam na tela, com a pessoa. */
export function registerSpikeTools(server: McpServer, { evidenceService, ok, fail }: SpikeToolDeps): void {
  const reply = ok as (data: unknown) => never;
  const spike = evidenceService.spike;
  const guard = async (task: () => unknown): Promise<never> => {
    try {
      return reply(await task());
    } catch (cause) {
      return (fail as (message: string) => never)(cause instanceof Error ? cause.message : String(cause));
    }
  };
  const withFolder = (view: SpikeView) => ({ ...view, folder: evidenceService.getSessionDir(view.doc.sessionId) });
  const receipt = (view: SpikeView) => ({ sessionId: view.doc.sessionId, title: view.doc.title, steps: view.steps, problems: view.problems });

  server.registerTool(
    'spike_list',
    { title: 'Listar Spikes', description: 'Só leitura. Lista os documentos de Spike desta máquina (Evidências → Spikes).', inputSchema: {} },
    async () => guard(() => spike.list())
  );

  server.registerTool(
    'spike_get',
    {
      title: 'Ler um Spike',
      description: 'Só leitura. Devolve o documento, os passos de evidência com id e número (3.1, 3.2), os arquivos da pasta e as pendências (problems) que impedem a publicação.',
      inputSchema: { sessionId }
    },
    async (a) => guard(() => withFolder(spike.get(a.sessionId)))
  );

  server.registerTool(
    'spike_create',
    {
      title: 'Criar Spike',
      description:
        'Cria o documento de Spike, que aparece em Evidências → Spikes. Com issueKey, título, descrição e horas vêm do Jira. Confira spike_list antes, para não criar outro da mesma issue. Com evidenceSessionId, usa uma evidência que já existe (ex.: a de qa_save_scenario_run_as_evidence) em vez de criar uma sessão vazia.',
      inputSchema: {
        issueKey: z.string().optional().describe('Chave da issue no Jira'),
        title: z.string().max(300).optional().describe('Obrigatório sem issueKey'),
        evidenceSessionId: z.string().optional().describe('Id de uma sessão de evidência existente')
      }
    },
    async (a) => guard(async () => withFolder(await spike.create({ issueKey: a.issueKey, title: a.title, sessionId: a.evidenceSessionId })))
  );

  server.registerTool(
    'spike_update',
    {
      title: 'Atualizar Spike',
      description:
        'Altera só os campos enviados. ATENÇÃO: listas (questions, decisions, findings, risks, nextSteps) são trocadas inteiras: leia com spike_get e reenvie os itens que devem ficar, com o mesmo id, para não apagar o que a pessoa escreveu. Devolve as pendências que sobraram.',
      inputSchema: { sessionId, ...spikeDocumentShape }
    },
    async ({ sessionId: id, ...patch }) =>
      guard(() => {
        const errors = spikeLinkErrors(spike.get(id), patch);
        if (errors.length) throw new Error(`Nada foi gravado. ${errors.join(' ')} Use spike_get para ver os ids.`);
        return receipt(spike.update(id, patch));
      })
  );

  server.registerTool(
    'spike_add_evidence',
    {
      title: 'Acrescentar evidência ao Spike',
      description: 'Cria um passo de evidência no Spike com uma prova em texto: chamada de API, consulta SQL ou anotação. Registre só o que foi executado de verdade, com a resposta real. Devolve o id do passo, para ligar em findings[].stepIds.',
      inputSchema: {
        sessionId,
        title: z.string().min(1).max(200),
        kind: z.enum(['api', 'sql', 'text']),
        request: z.string().optional().describe('api: método, URL e corpo; sql: a consulta'),
        response: z.string().min(1).describe('api: a resposta; sql: o resultado; text: o conteúdo'),
        meta: z.string().max(300).optional().describe('Ex.: "200 OK · 123 ms" ou "3 linhas · conexão local"')
      }
    },
    async (a) =>
      guard(() => {
        spike.get(a.sessionId); // recusa sessão que não é Spike antes de gravar o passo
        const step = evidenceService.addStep(a.sessionId, null, a.title).steps.at(-1)!;
        evidenceService.addBlock(a.sessionId, step.id, {
          kind: a.kind,
          phase: 'single',
          title: a.title,
          request: a.request && a.kind === 'api' ? maskSecretHeaders(a.request) : a.request,
          response: a.response,
          meta: a.meta
        });
        return { stepId: step.id, ...receipt(spike.get(a.sessionId)) };
      })
  );

  server.registerTool(
    'spike_generate_html',
    {
      title: 'Gerar o HTML do Spike',
      description: 'Gera a prévia do documento em HTML na pasta do Spike. Com pendências, sai marcado como rascunho. O PDF e a publicação no Jira são feitos pela pessoa, na tela do Hub.',
      inputSchema: { sessionId }
    },
    async (a) => guard(async () => ({ ...(await spike.report(a.sessionId, false)), problems: spike.get(a.sessionId).problems }))
  );
}
