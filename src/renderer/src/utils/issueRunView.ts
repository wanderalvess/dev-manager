// Funções puras da tela "Testar pela issue": trilha de etapas, textos de apoio e tratamento dos casos.
import { ISSUE_RUN_STAGES, ISSUE_RUN_STAGE_LABEL } from '../../../shared/issueRun';
import type { IssueRun, IssueRunCase, IssueRunListItem, IssueRunStage } from '../../../shared/issueRun';
import { pendingStepsTotal } from './issueRunRun';

export type StepperState = 'done' | 'current' | 'pending';

/** Mensagem do erro de uma chamada IPC sem o prefixo que o Electron acrescenta. */
export function errorText(err: unknown): string {
  return err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err);
}

export function stepState(current: IssueRunStage, stage: IssueRunStage): StepperState {
  const diff = ISSUE_RUN_STAGES.indexOf(stage) - ISSUE_RUN_STAGES.indexOf(current);
  return diff < 0 ? 'done' : diff === 0 ? 'current' : 'pending';
}

export const selectedCases = (run: IssueRun): IssueRunCase[] => run.cases.filter((c) => c.selected);

/** Casos marcados que o Zephyr recusaria por não estarem no ciclo. */
export const casesOutsideCycle = (run: IssueRun): IssueRunCase[] => run.cases.filter((c) => c.selected && c.inCycle === false);

/** Chaves que "marcar todos" marca: as que dá para executar (fora do ciclo o Zephyr recusa). */
export const selectableKeys = (cases: readonly IssueRunCase[]): string[] => cases.filter((c) => c.inCycle !== false).map((c) => c.key);

/** Passou da Execução com passo sem resultado: a trilha não pode mostrá-la como concluída. */
export const runIncomplete = (run: IssueRun): boolean => stepState(run.stage, 'run') === 'done' && pendingStepsTotal(selectedCases(run)) > 0;

/** Subtítulo da etapa na trilha; vazio quando ainda não há o que dizer. */
export function stageSubtitle(run: IssueRun, stage: IssueRunStage): string {
  const reached = stepState(run.stage, stage) !== 'pending';
  switch (stage) {
    case 'issue':
      return run.issueKey;
    case 'version':
      return reached && run.version ? run.version.version : '';
    case 'cases': {
      const selected = selectedCases(run).length;
      return reached && selected > 0 ? `${selected} ${selected === 1 ? 'caso' : 'casos'}` : '';
    }
    case 'run': {
      const started = selectedCases(run).filter((c) => c.sessionId);
      if (!reached || started.length === 0) return '';
      if (stepState(run.stage, 'run') === 'done') {
        const pending = pendingStepsTotal(started);
        if (pending > 0) return `${pending} ${pending === 1 ? 'passo pendente' : 'passos pendentes'}`;
        return `${started.length} ${started.length === 1 ? 'caso' : 'casos'}`;
      }
      const done = started.filter((c) => c.summary && c.summary.total > 0 && c.summary.pending === 0).length;
      return `${done} de ${started.length} ${started.length === 1 ? 'caso pronto' : 'casos prontos'}`;
    }
    case 'send':
      if (!reached) return '';
      return run.zephyr.status === 'sent' && run.jira.status === 'sent' ? 'enviado' : '';
  }
}

/** "Parou na Execução · 3 casos" / "Falta enviar ao Jira", para a lista de testes em andamento. */
export function listItemHint(item: IssueRunListItem): string {
  if (item.stage === 'send') {
    const missing = [item.zephyr !== 'sent' ? 'Zephyr' : '', item.jira !== 'sent' ? 'Jira' : ''].filter(Boolean);
    return missing.length === 0 ? 'Enviado ao Zephyr e ao Jira' : `Falta enviar ao ${missing.join(' e ao ')}`;
  }
  const base = `Parou em ${ISSUE_RUN_STAGE_LABEL[item.stage]}`;
  return item.selectedCount > 0 ? `${base} · ${item.selectedCount} de ${item.casesCount} casos` : base;
}

export interface ParsedCaseKeys {
  keys: string[];
  invalid: string[];
}

const CASE_KEY_RE = /^[A-Z][A-Z0-9_]*-T\d+$/;

/** Separa chaves de caso (PROJ-T123) por vírgula, espaço ou quebra de linha; sem repetir e separando as que não parecem chave. */
export function parseCaseKeys(text: string): ParsedCaseKeys {
  const keys: string[] = [];
  const invalid: string[] = [];
  for (const raw of text.split(/[\s,;]+/)) {
    const token = raw.trim().toUpperCase();
    if (!token) continue;
    const bucket = CASE_KEY_RE.test(token) ? keys : invalid;
    if (!bucket.includes(token)) bucket.push(token);
  }
  return { keys, invalid };
}

/** Chaves marcadas depois de marcar/desmarcar `key`. */
export function toggledSelection(cases: readonly IssueRunCase[], key: string, checked: boolean): string[] {
  return cases.filter((c) => (c.key === key ? checked : c.selected)).map((c) => c.key);
}

/** Aplica a seleção localmente (atualização otimista da tabela). */
export function withSelection(cases: readonly IssueRunCase[], keys: readonly string[]): IssueRunCase[] {
  const set = new Set(keys);
  return cases.map((c) => ({ ...c, selected: set.has(c.key) }));
}

/** Rótulo do botão de iniciar a execução. */
export function startLabel(selected: number): string {
  return selected === 0 ? 'Iniciar execução' : `Iniciar execução de ${selected} ${selected === 1 ? 'caso' : 'casos'}`;
}

/** Data curta para a lista de testes em andamento. */
export function formatUpdatedAt(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}
