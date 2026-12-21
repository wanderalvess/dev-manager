// Comentário consolidado do Jira para o envio único do fluxo "Testar pela issue" (wiki markup do Jira Server, REST v2).
import { evidenceReportBase, RESULT_LABEL, type EvidenceResult, type EvidenceSummary } from './evidenceTypes';
import type { IssueRunVersion } from './issueRun';

export interface IssueRunCommentCase {
  caseKey: string;
  name: string;
  summary: EvidenceSummary;
  /** Bugs abertos nos passos do caso. */
  bugKeys: readonly string[];
  environment?: string;
}

export interface IssueRunCommentInput {
  issueKey: string;
  version?: IssueRunVersion;
  cycleKey?: string;
  cases: readonly IssueRunCommentCase[];
  /** Nomes dos anexos já na issue (ou que irão nela). */
  attachments: readonly string[];
}

/** Uma linha só e sem marcação que quebraria o wiki do Jira (chaves, colchetes e barra). */
const clean = (s: string): string => s.replace(/[\r\n]+/g, ' ').replace(/[{}[\]|]/g, ' ').replace(/\s+/g, ' ').trim();

/** Reprovado se algum caso reprovou; senão bloqueado; aprovado só quando todos aprovaram; senão pendente. */
export function overallVerdict(cases: readonly { summary: EvidenceSummary }[]): EvidenceResult {
  if (cases.some((c) => c.summary.verdict === 'failed')) return 'failed';
  if (cases.some((c) => c.summary.verdict === 'blocked')) return 'blocked';
  return cases.length > 0 && cases.every((c) => c.summary.verdict === 'passed') ? 'passed' : 'pending';
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

function countsOf(s: EvidenceSummary): string {
  const parts = [plural(s.passed, 'aprovado', 'aprovados'), plural(s.failed, 'reprovado', 'reprovados')];
  if (s.blocked) parts.push(plural(s.blocked, 'bloqueado', 'bloqueados'));
  if (s.pending) parts.push(plural(s.pending, 'pendente', 'pendentes'));
  return `${parts.join(', ')} de ${plural(s.total, 'passo', 'passos')}`;
}

/** Nome do PDF de um caso na issue: o mesmo do relatório (`relatorio_CHAVE`), com a chave do caso quando o nome não a traz. */
export function issueRunReportName(task: string, caseKey: string): string {
  const base = evidenceReportBase('document', task);
  return `${base.toUpperCase().endsWith(caseKey.toUpperCase()) ? base : `${base}_${caseKey}`}.pdf`;
}

/** Comentário único da issue: versão testada, resultado geral e uma linha por caso. Só texto de resultado, sem dados sensíveis. */
export function buildIssueRunJiraComment(input: IssueRunCommentInput): string {
  const verdict = RESULT_LABEL[overallVerdict(input.cases)];
  const lines = [`*Teste da issue ${clean(input.issueKey)}* (Hub Manager)`];
  if (input.version) {
    const v = input.version;
    const extra = [v.routine ? `rotina ${clean(v.routine)}` : '', v.branch ?? ''].filter(Boolean).join(', ');
    lines.push(`Versão testada: *${clean(v.version)}*${extra ? ` (${extra})` : ''}${v.skipped ? ' - já estava instalada' : ''}`);
  }
  if (input.cycleKey) lines.push(`Ciclo do Zephyr: ${clean(input.cycleKey)}`);
  const environments = [...new Set(input.cases.map((c) => clean(c.environment ?? '')).filter(Boolean))];
  if (environments.length) lines.push(`Ambiente: ${environments.join('; ')}`);
  lines.push(`Resultado geral: *${verdict}* (${plural(input.cases.length, 'caso', 'casos')})`, '');
  for (const c of input.cases) {
    const bugs = [...new Set(c.bugKeys)];
    lines.push(`# ${clean(c.caseKey)} - ${clean(c.name)}: *${RESULT_LABEL[c.summary.verdict]}* (${countsOf(c.summary)})${bugs.length ? ` - ${bugs.length === 1 ? 'bug' : 'bugs'} ${bugs.map(clean).join(', ')}` : ''}`);
  }
  if (input.attachments.length) lines.push('', `Anexos: ${input.attachments.map((a) => `[^${a}]`).join(', ')}`);
  return lines.join('\n');
}
