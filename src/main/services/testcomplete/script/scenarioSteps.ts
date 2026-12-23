import type { TestCompleteStep, TestCompleteStepPart } from '../../../../shared/testCompleteStepTypes';
import type { DraftStep } from './stepRecorder';

const isMessage = (action: DraftStep['actions'][number]): boolean => action.type === 'message';

/** Junta ao passo de tela anterior os que só conferem valores na tela, e tira os que não fazem nada. */
function groupSteps(steps: readonly DraftStep[]): DraftStep[] {
  const grouped: DraftStep[] = [];
  for (const step of steps) {
    const previous = grouped[grouped.length - 1];
    const onlyChecks =
      step.kind === 'screen' &&
      step.queries.length === 0 &&
      step.actions.some((a) => a.type === 'check') &&
      step.actions.every((a) => a.type === 'check' || isMessage(a));
    if (onlyChecks && previous?.kind === 'screen') {
      previous.actions.push(...step.actions);
      previous.notices.push(...step.notices);
      continue;
    }
    const isEmpty = step.actions.length === 0 && step.queries.length === 0 && step.notices.length === 0;
    if (step.kind === 'screen' && isEmpty) continue;
    grouped.push({ ...step, actions: [...step.actions], notices: [...step.notices] });
  }
  return grouped;
}

/**
 * Corta a sequência em quatro partes, sem mudar a ordem: a preparação vai até o último comando que altera o banco antes
 * da primeira conferência; o que vem depois da última conferência desfaz a preparação.
 */
function partsOf(steps: readonly DraftStep[]): (TestCompleteStepPart | null)[] {
  const checks = steps.flatMap((step, i) => (step.kind === 'check' ? [i] : []));
  if (checks.length === 0) return steps.map(() => null);
  const [firstCheck] = checks;
  const lastCheck = checks[checks.length - 1];
  const lastChange = steps.slice(0, firstCheck).map((step) => step.queries.some((q) => q.changesData)).lastIndexOf(true);
  return steps.map((_, i) => {
    if (i <= lastChange) return 'before';
    if (i < firstCheck) return 'screen';
    return i <= lastCheck ? 'check' : 'restore';
  });
}

export function finishSteps(drafts: readonly DraftStep[]): TestCompleteStep[] {
  const steps = groupSteps(drafts);
  const parts = partsOf(steps);
  return steps.map((step, i) => ({ ...step, number: i + 1, part: parts[i] }));
}
