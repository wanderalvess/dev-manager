// Regras puras da etapa Execução do fluxo "Testar pela issue": quais casos entram, o texto de andamento e o que falta.
import { RESULT_LABEL, type EvidenceResult, type EvidenceStep } from '../../../shared/evidenceTypes';
import type { IssueRun, IssueRunCase } from '../../../shared/issueRun';

export type CaseChipTone = 'muted' | 'primary' | 'success' | 'danger' | 'warning';

export interface CaseChip {
  label: string;
  tone: CaseChipTone;
}

/** Casos que o QA marcou e que já têm evidência criada: são os que dá para executar. */
export function runnableCases(run: Pick<IssueRun, 'cases'>): IssueRunCase[] {
  return run.cases.filter((c) => c.selected && !!c.sessionId);
}

/** Marcados que ficaram sem evidência ao iniciar (ex.: o Zephyr não devolveu os passos): não entram na execução nem no envio. */
export function casesWithoutEvidence(run: Pick<IssueRun, 'cases'>): IssueRunCase[] {
  return run.cases.filter((c) => c.selected && !c.sessionId);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "2 de 5 passos · 2 prints"; sem print, só o andamento. */
export function caseProgressText(c: Pick<IssueRunCase, 'summary' | 'prints'>): string {
  const total = c.summary?.total ?? 0;
  if (total === 0) return 'Sem passos';
  const done = total - c.summary!.pending;
  const base = `${done} de ${plural(total, 'passo', 'passos')}`;
  return c.prints ? `${base} · ${plural(c.prints, 'print', 'prints')}` : base;
}

/** Estado do caso na coluna da esquerda: o veredito quando todos os passos têm resultado, senão o andamento. */
export function caseChip(c: Pick<IssueRunCase, 'summary'>, active: boolean): CaseChip {
  const s = c.summary;
  if (s && s.total > 0 && s.pending === 0) {
    const tone: Record<EvidenceResult, CaseChipTone> = { passed: 'success', failed: 'danger', blocked: 'warning', pending: 'muted' };
    return { label: RESULT_LABEL[s.verdict], tone: tone[s.verdict] };
  }
  if (active || (s && s.pending < s.total)) return { label: 'Em execução', tone: 'primary' };
  return { label: 'Pendente', tone: 'muted' };
}

/** Passos sem resultado em todos os casos que vão ser enviados. */
export function pendingStepsTotal(cases: readonly Pick<IssueRunCase, 'summary'>[]): number {
  return cases.reduce((sum, c) => sum + (c.summary?.pending ?? 0), 0);
}

/** Casos já lidos que não têm nenhum passo: o Zephyr recusaria o resultado. */
export function casesWithoutSteps(cases: readonly Pick<IssueRunCase, 'summary'>[]): number {
  return cases.filter((c) => c.summary?.total === 0).length;
}

/** Texto do rodapé: o que falta para liberar o envio (passo sem resultado, caso sem passos ou sem evidência). */
export function pendingHint(pending: number, withoutSteps = 0, withoutEvidence = 0): string {
  if (pending === 0 && withoutSteps > 0) return `${plural(withoutSteps, 'caso sem passos impede', 'casos sem passos impedem')} o envio`;
  if (pending === 0 && withoutEvidence > 0) return `${plural(withoutEvidence, 'caso sem evidência impede', 'casos sem evidência impedem')} o envio`;
  if (pending === 0) return 'Todos os passos têm resultado';
  return `${pending === 1 ? 'Falta' : 'Faltam'} ${plural(pending, 'passo', 'passos')} para liberar o envio`;
}

/** Passo em que o foco começa ao abrir um caso: o primeiro sem resultado, ou o primeiro se todos já têm. */
export function defaultStepId(steps: readonly Pick<EvidenceStep, 'id' | 'result'>[]): string | undefined {
  return (steps.find((s) => s.result === 'pending') ?? steps[0])?.id;
}

/** O passo selecionado continua válido se ainda existe; senão volta ao padrão. */
export function resolveSelectedStep(steps: readonly Pick<EvidenceStep, 'id' | 'result'>[], selectedId: string | undefined): string | undefined {
  return selectedId && steps.some((s) => s.id === selectedId) ? selectedId : defaultStepId(steps);
}

/** Chave do caso vizinho (delta -1 ou +1); `undefined` no começo ou no fim da lista. */
export function neighborCaseKey(cases: readonly Pick<IssueRunCase, 'key'>[], currentKey: string | undefined, delta: -1 | 1): string | undefined {
  const i = cases.findIndex((c) => c.key === currentKey);
  if (i < 0) return delta === 1 ? cases[0]?.key : undefined;
  return cases[i + delta]?.key;
}

/** "5 passos" no cabeçalho do caso. */
export function stepsRangeText(total: number): string {
  return plural(total, 'passo', 'passos');
}
