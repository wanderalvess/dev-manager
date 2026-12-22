import type { QaExecutionResult, QaStepExecutionResult } from './types';

/** `unverified`: nada divergiu, mas alguma regra não pôde ser conferida (JSONPath sem JSON, regex inválida, sem asserções). */
export type QaOutcome = 'passed' | 'failed' | 'unverified';

export function qaStepOutcome(step: Pick<QaStepExecutionResult, 'success' | 'assertions'>): QaOutcome {
  if (!step.success) return 'failed';
  return step.assertions.some((a) => a.status === 'warning') ? 'unverified' : 'passed';
}

export function qaResultOutcome(result: Pick<QaExecutionResult, 'success' | 'failedAssertions' | 'stepResults'>): QaOutcome {
  if (result.success) return 'passed';
  return result.failedAssertions > 0 || result.stepResults.some((s) => s.error) ? 'failed' : 'unverified';
}
