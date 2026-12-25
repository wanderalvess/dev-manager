// Funções puras da etapa Envio: totais do resumo, resultado geral e rótulos dos destinos.
import type { EvidenceResult } from '../../../shared/evidenceTypes';
import type { IssueRunCaseSend, IssueRunDestinationStatus, IssueRunSendPreview, IssueRunSendPreviewCase } from '../../../shared/issueRun';

export type SendTone = 'neutral' | 'success' | 'warning' | 'danger';

export interface SendTotals {
  passed: number;
  failed: number;
  blocked: number;
  pending: number;
  prints: number;
}

/** Mensagem do erro sem o prefixo que o Electron põe nas falhas de IPC. */
export const sendErrorText = (err: unknown): string =>
  (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

export function sendTotals(cases: readonly IssueRunSendPreviewCase[]): SendTotals {
  return cases.reduce<SendTotals>(
    (acc, c) => ({
      passed: acc.passed + c.summary.passed,
      failed: acc.failed + c.summary.failed,
      blocked: acc.blocked + c.summary.blocked,
      pending: acc.pending + c.summary.pending,
      prints: acc.prints + c.prints
    }),
    { passed: 0, failed: 0, blocked: 0, pending: 0, prints: 0 }
  );
}

/** Resultado de um caso: reprovado se algum passo falhou, senão bloqueado, aprovado só com todos os passos aprovados. */
export function caseVerdict(c: IssueRunSendPreviewCase): EvidenceResult {
  return c.summary.verdict;
}

/** Resultado geral do teste: o pior entre os casos; pendente se algum caso ainda não terminou ou não há casos. */
export function overallVerdict(cases: readonly IssueRunSendPreviewCase[]): EvidenceResult {
  if (cases.length === 0) return 'pending';
  const verdicts = cases.map(caseVerdict);
  if (verdicts.includes('failed')) return 'failed';
  if (verdicts.includes('blocked')) return 'blocked';
  if (verdicts.includes('pending')) return 'pending';
  return 'passed';
}

export const VERDICT_TONE: Record<EvidenceResult, SendTone> = { passed: 'success', failed: 'danger', blocked: 'warning', pending: 'neutral' };

/** "HH:MM" local de um instante ISO; vazio se inválido. */
export function formatSendTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Tudo que impede o envio, do fluxo e de cada caso, numa lista só. */
export const allProblems = (preview: Pick<IssueRunSendPreview, 'problems' | 'cases'>): string[] => [
  ...preview.problems,
  ...preview.cases.flatMap((c) => c.problems.map((p) => `${c.caseKey}: ${p}`))
];

/** Estado de um destino em texto (nunca só cor). `blocked`: ainda há pendência que impede o envio. */
export function destinationState(status: IssueRunDestinationStatus, at?: string, blocked = false): { label: string; tone: SendTone } {
  const time = formatSendTime(at);
  switch (status) {
    case 'sent':
      return { label: time ? `Enviado às ${time}` : 'Enviado', tone: 'success' };
    case 'partial':
      return { label: 'Enviado em parte', tone: 'warning' };
    case 'failed':
      return { label: 'Falhou', tone: 'danger' };
    default:
      if (blocked) return { label: 'Com pendências', tone: 'warning' };
      return { label: 'Pronto para enviar', tone: 'neutral' };
  }
}

/** O que o envio de um caso ao Zephyr fez, em uma linha. */
export function caseSendText(s: IssueRunCaseSend | undefined): string {
  if (!s) return '';
  if (s.status === 'failed') return s.error ? `Falhou: ${s.error}` : 'Falhou';
  const prints = s.attached === 1 ? '1 print anexado' : `${s.attached} prints anexados`;
  return s.attachFailed > 0 ? `${prints}, ${s.attachFailed} ${s.attachFailed === 1 ? 'falhou' : 'falharam'}` : prints;
}

/** Rótulo do botão principal: depois de uma tentativa, ele só completa o que falta. */
export const sendAllLabel = (zephyr: IssueRunDestinationStatus, jira: IssueRunDestinationStatus): string =>
  zephyr === 'idle' && jira === 'idle' ? 'Enviar para o Zephyr e o Jira' : 'Enviar o que falta';

export const joinCount = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
