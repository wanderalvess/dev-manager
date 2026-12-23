// As quatro partes do passo a passo do TestComplete e o endereço de cada uma na página.
import type { TestCompleteStep, TestCompleteStepPart } from '../../../shared/testCompleteStepTypes';

const PARTS: { part: TestCompleteStepPart | null; title: string; hint: string }[] = [
  { part: 'before', title: 'Antes de começar', hint: 'Rode na ordem e faça COMMIT. Anote o resultado de cada SELECT: é o valor de antes.' },
  { part: 'screen', title: 'Na tela', hint: 'O que fazer no programa, na ordem.' },
  { part: 'check', title: 'Conferir no banco', hint: 'Compare o resultado de cada consulta com os valores esperados.' },
  { part: 'restore', title: 'Voltar ao normal', hint: 'Só depois da conferência. Não rode antes da venda. Se o valor anotado era outro, use o anotado.' },
  { part: null, title: 'Passo a passo', hint: 'Este cenário não confere nada no banco, então não dá para saber onde a preparação termina. Os passos vão numa sequência só.' }
];

/** As partes que o cenário tem, na ordem, com os passos de cada uma. */
export const scenarioParts = (steps: readonly TestCompleteStep[]) =>
  PARTS.map((p) => ({ ...p, steps: steps.filter((s) => s.part === p.part) })).filter((p) => p.steps.length > 0);

export const partAnchor = (prefix: string, part: TestCompleteStepPart | null): string => `${prefix}-parte-${part ?? 'unica'}`;

export const scrollToAnchor = (id: string): void => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

