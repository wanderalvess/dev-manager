/** Publicação do documento de Spike no Jira: o comentário varia de caso para caso, então quem publica escolhe o formato. */
import type { SpikeProblem } from './spikeChecks';
import { SPIKE_ANSWER_STATUS_LABEL, SPIKE_VERDICT_LABEL, type SpikeDocument } from './spikeDocument';

/** `full`: resumo da conclusão inteiro. `verdict`: só o veredito com a frase. `none`: apenas os anexos. */
export const SPIKE_COMMENT_MODES = ['full', 'verdict', 'none'] as const;
export type SpikeCommentMode = (typeof SPIKE_COMMENT_MODES)[number];
export const SPIKE_COMMENT_MODE_LABEL: Record<SpikeCommentMode, string> = {
  full: 'Resumo da conclusão inteiro',
  verdict: 'Só o veredito e a frase',
  none: 'Sem comentário (só os anexos)'
};

export const isSpikeCommentMode = (value: unknown): value is SpikeCommentMode => SPIKE_COMMENT_MODES.includes(value as SpikeCommentMode);

export interface SpikeJiraPreview {
  issueKey?: string;
  /** Texto proposto para o comentário, em marcação do Jira; vazio no modo `none`. */
  comment: string;
  /** Arquivos que serão anexados: o PDF do documento e os anexos citados que existem na pasta. */
  attachments: string[];
  /** Anexos citados no documento que não estão na pasta da sessão: não serão enviados. */
  missing: string[];
  /** Com pendência, a publicação é recusada. */
  problems: SpikeProblem[];
}

export interface SpikeJiraResult {
  success: boolean;
  issueKey?: string;
  attached: string[];
  commentPosted: boolean;
  failedStep?: 'report' | 'attach' | 'comment';
  error?: string;
}

const oneLine = (text: string | undefined): string => (text ?? '').replace(/[\r\n]+/g, ' ').trim();
/** Célula de tabela do Jira: barra vertical e chaves quebrariam a marcação. */
const cell = (text: string | undefined): string => oneLine(text).replace(/\|/g, '/').replace(/[{}]/g, '') || '-';

/** Comentário em wiki markup do Jira Server (REST v2). */
export function buildSpikeJiraComment(doc: SpikeDocument, mode: SpikeCommentMode, attached: readonly string[]): string {
  if (mode === 'none') return '';
  const lines = [`*Spike* - ${oneLine(doc.title)}`];
  if (doc.verdict) lines.push(`Veredito: *${SPIKE_VERDICT_LABEL[doc.verdict]}*`);
  if (doc.headline) lines.push(oneLine(doc.headline));
  if (mode === 'full') {
    if (doc.questions.length) {
      lines.push('', 'h4. Dúvidas da issue', '||#||Dúvida||Situação||Resposta||');
      doc.questions.forEach((q, i) => lines.push(`|${i + 1}|${cell(q.text)}|${q.status ? SPIKE_ANSWER_STATUS_LABEL[q.status] : '-'}|${cell(q.answer)}|`));
    }
    if (doc.decisions.length) {
      lines.push('', 'h4. O que precisa de decisão');
      for (const d of doc.decisions) lines.push(`* ${d.who ? `*${oneLine(d.who)}:* ` : ''}${oneLine(d.text)}`);
    }
    const conclude = doc.nextSteps.filter((n) => n.kind === 'conclude');
    if (conclude.length) {
      lines.push('', 'h4. Próximos passos');
      for (const n of conclude) lines.push(`# ${oneLine(n.text)}`);
    }
  }
  if (attached.length) lines.push('', `Documento completo em anexo: ${attached.join(', ')}`);
  return lines.join('\n');
}
