import { maskSecretHeaders, type EvidenceSession, type EvidenceStep } from './evidenceTypes';

/** Tipo de issue de subtarefa que o projeto aceita (ex.: "Bug (Sub-tarefa)"). */
export interface JiraSubtaskType {
  id: string;
  name: string;
}

/** Campo obrigatório do tipo de bug que o Hub não preenche sozinho. Com `options`, o QA escolhe numa lista. */
export interface JiraBugRequiredField {
  id: string;
  name: string;
  /** Valores permitidos (prioridade, select, multi-select). Sem lista, o Hub não sabe preencher. */
  options?: { id: string; name: string }[];
  /** O Jira espera uma lista (multi-select, componentes, versões). */
  multiple?: boolean;
}

/** O que o Hub descobre no Jira antes de abrir o bug: issue principal, tipos de subtarefa e campos obrigatórios. */
export interface EvidenceBugContext {
  success: boolean;
  error?: string;
  parentKey?: string;
  parentSummary?: string;
  projectKey?: string;
  /** Responsável da issue principal (login): costuma ser o dev que vai corrigir. */
  parentAssignee?: { name: string; displayName?: string };
  types?: JiraSubtaskType[];
  /** Tipo sugerido: o primeiro com "bug" no nome. */
  typeId?: string;
  fields?: JiraBugRequiredField[];
}

export interface EvidenceBugInput {
  /** Passos reprovados que este bug cobre: um (um bug por passo) ou vários (um bug com todos). */
  stepIds: string[];
  parentKey: string;
  issueTypeId: string;
  summary: string;
  description: string;
  /** Login do responsável no Jira (vazio: sem responsável). */
  assignee?: string;
  /** Valores escolhidos para os campos obrigatórios: id do campo → id da opção (ou ids, se múltiplo). */
  fieldValues?: Record<string, string | string[]>;
  /** Anexa o print e o vídeo dos passos. */
  attachMedia: boolean;
  /** O QA conferiu o rascunho e autorizou: sem isso nada é enviado. */
  confirmed: boolean;
}

export interface EvidenceBugResult {
  success: boolean;
  bugKey?: string;
  url?: string;
  attached?: string[];
  error?: string;
}

const clean = (s: string | undefined): string => (s ?? '').replace(/\r\n/g, '\n').trim();
/** Uma linha sem quebras, para título e itens de lista do Jira. */
const oneLine = (s: string | undefined, max: number): string => clean(s).replace(/\s*\n\s*/g, ' ').slice(0, max);
/** Bloco de texto no Jira sem que *, _, { ou | do conteúdo virem formatação. */
const noformat = (s: string): string => `{noformat}\n${s.replace(/\{noformat\}/gi, '')}\n{noformat}`;

/** Passos na ordem da evidência (a escolha pode chegar em qualquer ordem). */
const inOrder = (session: EvidenceSession, steps: readonly EvidenceStep[]): EvidenceStep[] => {
  const pos = (st: EvidenceStep) => {
    const i = session.steps.findIndex((s) => s.id === st.id);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...steps].sort((x, y) => pos(x) - pos(y));
};

const stepNumber = (session: EvidenceSession, step: EvidenceStep): number => session.steps.findIndex((s) => s.id === step.id) + 1;

/**
 * Título do bug: "[caso] o que aconteceu". Com vários passos juntos: "[caso] N falhas: a; b".
 * O Jira limita o resumo a 255 caracteres.
 */
export function buildBugSummary(session: EvidenceSession, stepOrSteps: EvidenceStep | readonly EvidenceStep[]): string {
  const steps = inOrder(session, Array.isArray(stepOrSteps) ? stepOrSteps : [stepOrSteps as EvidenceStep]);
  const prefix = /-T\d+$/i.test(session.task.trim()) ? `[${session.task.trim().toUpperCase()}] ` : '';
  const what = (st: EvidenceStep, max: number) => oneLine(st.actual, max) || oneLine(st.title, max);
  if (steps.length === 1) return `${prefix}${what(steps[0], 120)}`.slice(0, 255);
  return `${prefix}${steps.length} falhas: ${steps.map((st) => what(st, 60)).join('; ')}`.slice(0, 255);
}

/** Esperado, obtido e provas (API/SQL) de um passo que falhou. */
function failureLines(step: EvidenceStep, heading: string, dev = false): string[] {
  // Evidência de dev não tem esperado × obtido no passo: o dev descreve aqui no rascunho.
  const lines = [`${heading}. ${dev ? 'Comportamento esperado' : 'Resultado esperado'}`, clean(step.expected) || (dev ? '_(descreva o comportamento esperado)_' : '_(não informado)_'), ''];
  lines.push(`${heading}. ${dev ? 'Comportamento atual' : 'Resultado obtido'}`, clean(step.actual) || '_(não informado: descreva o que aconteceu)_', '');
  const proofs = (step.blocks ?? []).filter((b) => b.kind !== 'text' && (b.request || b.response));
  if (proofs.length) {
    lines.push(`${heading}. Provas do passo`);
    for (const b of proofs.slice(0, 3)) {
      const label = b.kind === 'api' ? 'API' : 'SQL';
      lines.push(`*${label}${b.title ? ` - ${oneLine(b.title, 80)}` : ''}*`);
      // Requisições digitadas à mão podem ter credencial em claro: mascara antes de ir para o bug.
      if (b.request) lines.push(noformat(maskSecretHeaders(clean(b.request)).slice(0, 1500)));
      if (b.response) lines.push(noformat(clean(b.response).slice(0, 1500)));
    }
    lines.push('');
  }
  return lines;
}

/**
 * Descrição do bug no formato do Jira, montada só com o que está na evidência:
 * contexto, pré-condição, passos até o último que falhou (com os dados), esperado × obtido de cada falha e ambiente.
 * Com vários passos, cada falha ganha a sua seção e os passos que falharam ficam marcados na lista.
 */
export function buildBugDescription(session: EvidenceSession, stepOrSteps: EvidenceStep | readonly EvidenceStep[]): string {
  const failed = inOrder(session, Array.isArray(stepOrSteps) ? stepOrSteps : [stepOrSteps as EvidenceStep]);
  const last = failed[failed.length - 1];
  const lastIndex = session.steps.findIndex((s) => s.id === last.id);
  const upto = lastIndex >= 0 ? session.steps.slice(0, lastIndex + 1) : failed;
  const failedIds = new Set(failed.map((s) => s.id));
  const numbers = failed.map((st) => stepNumber(session, st) || upto.length);
  const lines: string[] = [];
  const origin = [
    session.task && `*Origem:* ${oneLine(session.task, 60)}`,
    session.cycleKey && `*Ciclo:* ${session.cycleKey}`,
    session.kind === 'dev'
      ? `*${failed.length === 1 ? 'Passo' : 'Passos'} com problema:* ${numbers.join(', ')}`
      : failed.length === 1
        ? `*Passo que falhou:* ${numbers[0]}`
        : `*Passos que falharam:* ${numbers.join(', ')}`
  ]
    .filter(Boolean)
    .join(' · ');
  lines.push(origin, '');
  if (clean(session.objective)) lines.push('h3. Objetivo', clean(session.objective), '');
  if (clean(session.precondition)) lines.push('h3. Pré-condição', clean(session.precondition), '');
  lines.push('h3. Passos para reproduzir');
  for (const s of upto) {
    lines.push(`# ${oneLine(s.title, 200)}${failed.length > 1 && failedIds.has(s.id) ? ' *(falhou)*' : ''}`);
    if (clean(s.testData)) lines.push(`#* Dados: ${oneLine(s.testData, 400)}`);
  }
  lines.push('');
  const dev = session.kind === 'dev';
  if (failed.length === 1) lines.push(...failureLines(failed[0], 'h3', dev));
  else
    failed.forEach((st, i) => {
      lines.push(`h3. Falha ${i + 1}: passo ${numbers[i]} - ${oneLine(st.title, 150)}`);
      lines.push(...failureLines(st, 'h4', dev));
    });
  const env = [clean(session.environment), session.tester ? `Responsável pelo teste: ${oneLine(session.tester, 80)}` : ''].filter((l) => l !== '');
  if (env.length) lines.push('h3. Ambiente', ...env, '');
  lines.push(`_Aberto pelo Hub a partir da evidência de ${dev ? 'desenvolvimento' : 'teste'}._`);
  return lines.join('\n').trim();
}

/** Valor de um campo obrigatório no formato que a API do Jira espera: {id} ou [{id}]. */
export function jiraFieldValue(field: JiraBugRequiredField, value: string | string[]): unknown {
  const ids = (Array.isArray(value) ? value : [value]).filter(Boolean);
  return field.multiple ? ids.map((id) => ({ id })) : ids[0] ? { id: ids[0] } : undefined;
}
