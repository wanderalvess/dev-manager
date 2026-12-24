import type {
  QaRegressionAssertion,
  QaRegressionStep,
  QaRegressionTemplate
} from '../../../shared/types';

/** Cria um template em branco com um passo e uma asserção de exemplo. */
export function createBlankTemplate(now: number = Date.now()): QaRegressionTemplate {
  const iso = new Date(now).toISOString();
  return {
    id: `template-${now}`,
    name: 'Novo template',
    description: '',
    category: 'Geral',
    author: 'QA',
    version: '1.0.0',
    createdAt: iso,
    updatedAt: iso,
    defaultVariables: { codFilial: '1', numCupom: '4387' },
    steps: [
      {
        id: `step-${now}`,
        title: 'Passo 1',
        tableName: 'PCNFSAID',
        enabled: true,
        query: 'SELECT * FROM PCNFSAID WHERE CODFILIAL = :codFilial AND NUMNOTA = :numCupom',
        assertions: [
          {
            id: `ass-${now}`,
            column: 'CODFILIAL',
            expectedType: 'literal',
            expectedValue: '1'
          }
        ]
      }
    ]
  };
}

export function duplicateTemplate(
  tmpl: QaRegressionTemplate,
  now: number = Date.now()
): QaRegressionTemplate {
  const iso = new Date(now).toISOString();
  return {
    ...tmpl,
    id: `${tmpl.id}-copia-${now}`,
    name: `${tmpl.name} (Cópia)`,
    createdAt: iso,
    updatedAt: iso
  };
}

export function createNewStep(stepCount: number, now: number = Date.now()): QaRegressionStep {
  return {
    id: `step-${now}`,
    title: `Passo ${stepCount + 1}`,
    tableName: 'PCPEDC',
    enabled: true,
    query: 'SELECT * FROM PCPEDC WHERE CODFILIAL = :codFilial AND NUMCUPOM = :numCupom',
    assertions: []
  };
}

export function createNewAssertion(now: number = Date.now()): QaRegressionAssertion {
  return {
    id: `ass-${now}`,
    column: 'VLTOTAL',
    expectedType: 'jsonPath',
    expectedValue: '$.vlTotal'
  };
}

/** O que impede salvar o template (null = pode). */
export function getTemplateSaveError(template: QaRegressionTemplate): string | null {
  if (!template.name.trim()) return 'Informe o nome do template.';
  const sample = template.sampleJson?.trim();
  if (sample) {
    try {
      JSON.parse(sample);
    } catch {
      return 'O JSON de exemplo não é válido. Corrija ou deixe em branco.';
    }
  }
  return null;
}

/** Substitui um passo por índice sem mutar o array original. */
export function replaceStepAt(
  template: QaRegressionTemplate,
  stepIndex: number,
  step: QaRegressionStep
): QaRegressionTemplate {
  const steps = [...template.steps];
  steps[stepIndex] = step;
  return { ...template, steps };
}

/** Substitui uma asserção de um passo por índice sem mutar o original. */
export function replaceAssertionAt(
  template: QaRegressionTemplate,
  stepIndex: number,
  assertionIndex: number,
  assertion: QaRegressionAssertion
): QaRegressionTemplate {
  const step = template.steps[stepIndex];
  const assertions = [...step.assertions];
  assertions[assertionIndex] = assertion;
  return replaceStepAt(template, stepIndex, { ...step, assertions });
}

/** Mantém o índice ativo dentro dos limites após remover um passo. */
export function clampActiveIndex(activeIndex: number, remainingCount: number): number {
  return activeIndex >= remainingCount ? Math.max(0, remainingCount - 1) : activeIndex;
}

/** Nome do arquivo que o serviço usa para o id: dois ids com o mesmo nome se sobrescrevem. */
export const templateFileId = (id: string): string => id.replace(/[^a-zA-Z0-9_-]/g, '');

/** Templates de um arquivo importado: um só ou a lista do "Exportar Todos". Lança quando algum não serve, sem importar pela metade. */
export function parseImportedTemplates(text: string): QaRegressionTemplate[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  const list = (Array.isArray(parsed) ? parsed : [parsed]) as Partial<QaRegressionTemplate>[];
  if (!list.length) throw new Error('O arquivo não tem nenhum template.');
  const bad = list.findIndex((t) => !t || typeof t.id !== 'string' || !templateFileId(t.id) || !isValidImportedTemplate(t));
  if (bad >= 0) throw new Error(list.length === 1 ? 'O arquivo não é um template de regressivo (faltam id, nome ou passos).' : `O item ${bad + 1} do arquivo não é um template válido (faltam id, nome ou passos). Nada foi importado.`);
  return list as QaRegressionTemplate[];
}

export function isValidImportedTemplate(value: Partial<QaRegressionTemplate>): boolean {
  return Boolean(value.id && value.name && Array.isArray(value.steps));
}

export function countAssertions(tmpl: QaRegressionTemplate): number {
  return tmpl.steps.reduce((acc, s) => acc + s.assertions.length, 0);
}
