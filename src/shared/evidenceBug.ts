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
  stepId: string;
  parentKey: string;
  issueTypeId: string;
  summary: string;
  description: string;
  /** Login do responsável no Jira (vazio: sem responsável). */
  assignee?: string;
  /** Valores escolhidos para os campos obrigatórios: id do campo → id da opção (ou ids, se múltiplo). */
  fieldValues?: Record<string, string | string[]>;
  /** Anexa o print e o vídeo do passo. */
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

/** Título do bug: "[caso] título do passo". O Jira limita o resumo a 255 caracteres. */
export function buildBugSummary(session: EvidenceSession, step: EvidenceStep): string {
  const prefix = /-T\d+$/i.test(session.task.trim()) ? `[${session.task.trim().toUpperCase()}] ` : '';
  const what = oneLine(step.actual, 120) || oneLine(step.title, 120);
  return `${prefix}${what}`.slice(0, 255);
}

/**
 * Descrição do bug no formato do Jira, montada só com o que está na evidência:
 * contexto, pré-condição, passos até o que falhou (com os dados), esperado × obtido e ambiente.
 */
export function buildBugDescription(session: EvidenceSession, step: EvidenceStep): string {
  const index = session.steps.findIndex((s) => s.id === step.id);
  const upto = index >= 0 ? session.steps.slice(0, index + 1) : [step];
  const lines: string[] = [];
  const origin = [session.task && `*Origem:* ${oneLine(session.task, 60)}`, session.cycleKey && `*Ciclo:* ${session.cycleKey}`, `*Passo que falhou:* ${upto.length}`]
    .filter(Boolean)
    .join(' · ');
  lines.push(origin, '');
  if (clean(session.objective)) lines.push('h3. Objetivo', clean(session.objective), '');
  if (clean(session.precondition)) lines.push('h3. Pré-condição', clean(session.precondition), '');
  lines.push('h3. Passos para reproduzir');
  for (const s of upto) {
    lines.push(`# ${oneLine(s.title, 200)}`);
    if (clean(s.testData)) lines.push(`#* Dados: ${oneLine(s.testData, 400)}`);
  }
  lines.push('', 'h3. Resultado esperado', clean(step.expected) || '_(não informado)_', '');
  lines.push('h3. Resultado obtido', clean(step.actual) || '_(não informado: descreva o que aconteceu)_', '');
  const proofs = (step.blocks ?? []).filter((b) => b.kind !== 'text' && (b.request || b.response));
  if (proofs.length) {
    lines.push('h3. Provas do passo');
    for (const b of proofs.slice(0, 3)) {
      const label = b.kind === 'api' ? 'API' : 'SQL';
      lines.push(`*${label}${b.title ? ` - ${oneLine(b.title, 80)}` : ''}*`);
      // Requisições digitadas à mão podem ter credencial em claro: mascara antes de ir para o bug.
      if (b.request) lines.push(noformat(maskSecretHeaders(clean(b.request)).slice(0, 1500)));
      if (b.response) lines.push(noformat(clean(b.response).slice(0, 1500)));
    }
    lines.push('');
  }
  const env = [clean(session.environment), session.tester ? `Responsável pelo teste: ${oneLine(session.tester, 80)}` : ''].filter((l) => l !== '');
  if (env.length) lines.push('h3. Ambiente', ...env, '');
  lines.push('_Aberto pelo Hub a partir da evidência de teste._');
  return lines.join('\n').trim();
}

/** Valor de um campo obrigatório no formato que a API do Jira espera: {id} ou [{id}]. */
export function jiraFieldValue(field: JiraBugRequiredField, value: string | string[]): unknown {
  const ids = (Array.isArray(value) ? value : [value]).filter(Boolean);
  return field.multiple ? ids.map((id) => ({ id })) : ids[0] ? { id: ids[0] } : undefined;
}
