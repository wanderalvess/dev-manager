/** Modelos de prompt que os QAs colam no Copilot do VS Code. Texto fiel ao que o time já usa. */

export type QaPromptKind = 'bug' | 'casos' | 'automacao' | 'fim-a-fim';

export interface QaPromptInput {
  /** URL ou chave da issue (ex.: https://…/browse/DDWMISSI-5712 ou DDWMISSI-5712). */
  issue: string;
  /** Responsável pelo bug (só bug). */
  developer?: string;
  /** Descrição livre: bugs em linguagem natural (bug) ou a funcionalidade (fim a fim). */
  description?: string;
  /** URL do ciclo de teste (só automação). */
  cycle?: string;
}

export const QA_PROMPT_LABELS: Record<QaPromptKind, string> = {
  bug: 'Criar bug',
  casos: 'Gerar casos de teste',
  automacao: 'Gerar automação',
  'fim-a-fim': 'Casos de teste fim a fim'
};

const SKILL = 'skills\\gerar-caso-teste\\SKILL.md';

/** Campos que ainda viram marcador {…} no prompt: enviado assim, o Copilot criaria itens com o marcador no texto. */
export function missingQaPromptFields(kind: QaPromptKind, input: QaPromptInput): string[] {
  const needs: Record<QaPromptKind, [string, string | undefined][]> = {
    bug: [['Issue', input.issue], ['Responsável', input.developer], ['Bugs em linguagem natural', input.description]],
    casos: [['Issue', input.issue]],
    automacao: [['Ciclo de teste', input.cycle]],
    'fim-a-fim': [['Issue', input.issue], ['Funcionalidade', input.description]]
  };
  return needs[kind].filter(([, value]) => !value?.trim()).map(([label]) => label);
}

/** Monta o prompt. Campos vazios viram marcadores {…} para o QA completar antes de colar. */
export function buildQaPrompt(kind: QaPromptKind, input: QaPromptInput): string {
  const issue = input.issue.trim() || '{ISSUE}';
  const dev = input.developer?.trim() || '{DESENVOLVEDOR}';
  const desc = input.description?.trim() || '{DESCRIÇÃO DO BUG RESUMIDO EM LINGUAGEM NATURAL}';
  switch (kind) {
    case 'bug':
      return `Crie os seguintes bugs para o responsável ${dev}, na issue ${issue}, segue os bugs: \n${desc}`;
    case 'casos':
      return `Gerar casos de testes em step by step (API) com passos completos (bem escrito) utilizando a ${SKILL}, com base na issue (${issue}). DEVE analisar os casos de testes existentes que estejam de acordo com a funcionalidade e reaproveitá-los se aplicável. Em seguida, crie um ciclo de teste e relacione na issue do tipo [Execução de TI (Sub-tarefa)]`;
    case 'automacao': {
      const cycle = input.cycle?.trim() || '{CICLO_URL}';
      return `Crie automações com base no ciclo (${cycle}). DEVE analisar os casos de testes existentes e criar automações seguindo a estrutura. DEVE criar automações sem prejudicar outras que já estão funcionando.`;
    }
    case 'fim-a-fim':
      return `Gerar casos de testes em step by step para o fim a fim utilizando a ${SKILL}, com base em: ${desc}. DEVE analisar os casos de testes existentes que estejam de acordo com a funcionalidade e reaproveitá-los se aplicável. Em seguida, crie um ciclo de teste e relacione na issue ${issue} do tipo [Execução de TI (Sub-tarefa)]`;
  }
}
