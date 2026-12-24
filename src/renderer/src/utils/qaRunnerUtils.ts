import type {
  DatabaseConnectionConfig,
  QaExecutionResult,
  QaRegressionTemplate,
  QaStepExecutionResult
} from '../../../shared/types';
import { qaStepOutcome } from '../../../shared/qaRegressionOutcome';
import { autoExtractVariablesFromJson } from './qaRegressionRendererUtils';

export type QaRunnerAssertionStatus = QaStepExecutionResult['assertions'][number]['status'];

/** Converte as variáveis padrão do template (valores arbitrários) em mapa de strings. */
export function buildDefaultVariables(template: QaRegressionTemplate): Record<string, string> {
  const def = template.defaultVariables || {};
  const strMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(def)) {
    strMap[k] = String(v);
  }
  return strMap;
}

/** O que o QA mudou nos binds: valor digitado, ou null quando ele removeu o bind. */
export type VariableEdits = Record<string, string | null>;

/** Binds do payload. O mesmo dado pode vir com outro nome (filial, numNota), e aí também vale mais que o exemplo do template. */
export function variablesFromPayload(rawJson: string): Record<string, string> {
  const found = autoExtractVariablesFromJson(rawJson);
  return {
    ...found,
    ...(found.codFilial === undefined && found.filial !== undefined ? { codFilial: found.filial } : {}),
    ...(found.numCupom === undefined && found.numNota !== undefined ? { numCupom: found.numNota } : {})
  };
}

/** Binds em uso, do mais fraco ao mais forte: exemplo do template, payload colado e o que o QA digitou. */
export function resolveRunnerVariables(template: QaRegressionTemplate | null, rawJson: string, edits: VariableEdits): Record<string, string> {
  const merged: VariableEdits = { ...(template ? buildDefaultVariables(template) : {}), ...variablesFromPayload(rawJson), ...edits };
  return Object.fromEntries(Object.entries(merged).filter((e): e is [string, string] => e[1] !== null));
}

/** Junta às edições o que mudou entre a lista mostrada e a nova. */
export function mergeVariableEdits(edits: VariableEdits, shown: Record<string, string>, next: Record<string, string>): VariableEdits {
  const out = { ...edits };
  for (const [key, value] of Object.entries(next)) if (shown[key] !== value) out[key] = value;
  for (const key of Object.keys(shown)) if (!(key in next)) out[key] = null;
  return out;
}

/** O validador só consulta o WinThor: conexão de outro banco não entra na lista. */
export function onlyOracleConnections(connections: DatabaseConnectionConfig[] | undefined): DatabaseConnectionConfig[] {
  return (connections ?? []).filter((c) => c.type === 'oracle');
}

/** A conexão escolhida, se ainda existe; senão a primeira Oracle. Vazio quando não há nenhuma. */
export function resolveConnectionId(oracleConnections: Array<{ id: string }>, chosenId: string): string {
  return oracleConnections.some((c) => c.id === chosenId) ? chosenId : oracleConnections[0]?.id ?? '';
}

/** Após a execução, expande só os passos com falha ou não verificados; se não houver, expande todos. */
export function computeInitialExpandedSteps(result: QaExecutionResult): Set<string> {
  const failedIds = new Set<string>();
  result.stepResults.forEach((s) => {
    if (qaStepOutcome(s) !== 'passed') failedIds.add(s.stepId);
  });
  return failedIds.size > 0 ? failedIds : new Set(result.stepResults.map((s) => s.stepId));
}

export function toggleStepId(current: Set<string>, stepId: string): Set<string> {
  const next = new Set(current);
  if (next.has(stepId)) next.delete(stepId);
  else next.add(stepId);
  return next;
}

export function getAssertionRowClass(status: QaRunnerAssertionStatus): string {
  if (status === 'failed') return 'bg-danger/5';
  if (status === 'warning') return 'bg-warning/5';
  return 'hover:bg-muted/20';
}

export function getAssertionBadgeClass(status: QaRunnerAssertionStatus): string {
  if (status === 'passed') {
    return 'bg-success/10 text-success border-success/30';
  }
  if (status === 'failed') {
    return 'bg-danger/10 text-danger border-danger/30';
  }
  return 'bg-warning/10 text-warning border-warning/30';
}

export function getAssertionBadgeLabel(status: QaRunnerAssertionStatus): string {
  if (status === 'passed') return 'Aprovado';
  if (status === 'failed') return 'Reprovado';
  return 'Alerta';
}
