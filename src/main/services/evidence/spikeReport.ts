import type { EvidenceSession, EvidenceStep } from '../../../shared/evidenceTypes';
import {
  SPIKE_ANSWER_STATUS_LABEL,
  SPIKE_PROOF_LABEL,
  SPIKE_SECTIONS,
  SPIKE_VERDICT_LABEL,
  type SpikeDocument,
  type SpikeFinding,
  type SpikeSectionDef,
  type SpikeSectionId
} from '../../../shared/spikeDocument';
import { renderBlocks } from './evidenceBlockHtml';
import { esc } from './evidenceHtmlUtils';
import { COPY_SCRIPT, CSS } from './evidenceReportStyles';
import { SPIKE_COLORS, SPIKE_CSS, spikePageCss } from './spikeReportStyles';
import { spikeTextToHtml } from './spikeText';

export interface SpikeReportOptions {
  /** Há pendência de publicação: a capa sai marcada como rascunho. */
  draft: boolean;
  generatedAt: Date;
  /** Texto do rodapé de cada página (ex.: aviso de propriedade da empresa). Sem ele, sai só a origem do documento. */
  footerText?: string;
  /** Logo da capa, como data URL ou nome de arquivo ao lado do HTML. Vem da configuração de quem gera, nunca do código. */
  logo?: string;
}

/** Linhas que cabem numa página A4 com as margens do documento, com folga para título e cabeçalho do bloco. */
const PAGE_LINES = 52;
const WRAP_AT = 105;
const textLines = (text: string | undefined): number => (text ? text.split(/\r?\n/).reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / WRAP_AT)), 0) : 0);

/** Estimativa de altura do passo, em linhas de texto, para decidir se ele cabe inteiro numa página. */
export function spikeStepLines(step: EvidenceStep): number {
  const fields = textLines(step.testData) + textLines(step.expected) + textLines(step.actual);
  const blocks = (step.blocks ?? []).reduce((sum, b) => sum + 5 + textLines(b.request) + textLines(b.response) + textLines(b.expected), 0);
  return 3 + fields + blocks + (step.screenshot ? 24 : 0);
}

/** Formas diagonais da capa, no espírito do modelo: contornos finos em laranja e ciano e dois traços cheios. */
const COVER_ART = `<svg viewBox="0 0 210 297" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <g fill="none" stroke-width="0.35" transform="rotate(22 160 150)">
    <rect x="148" y="-20" width="34" height="250" rx="17" stroke="${SPIKE_COLORS.orange}"/>
    <rect x="128" y="60" width="26" height="210" rx="13" stroke="${SPIKE_COLORS.cyan}"/>
    <line x1="196" y1="40" x2="196" y2="200" stroke="${SPIKE_COLORS.orange}"/>
    <line x1="141" y1="86" x2="141" y2="150" stroke="${SPIKE_COLORS.cyan}" stroke-width="6" stroke-linecap="round"/>
    <line x1="190" y1="215" x2="190" y2="245" stroke="${SPIKE_COLORS.orange}" stroke-width="2.4" stroke-linecap="round"/>
  </g>
</svg>`;

const multiline = (value: string | undefined): string => esc(value).replace(/\r?\n/g, '<br>');
const dateOnly = (d: Date): string => d.toLocaleDateString('pt-BR');
const hoursText = (n: number | undefined): string | undefined => (n === undefined ? undefined : `${String(n).replace('.', ',')}h`);

/** Passos que entram no documento, com o número que recebem na seção 3 (3.1, 3.2...). */
export function spikeIncludedSteps(doc: SpikeDocument, session: EvidenceSession): { step: EvidenceStep; ref: string }[] {
  const excluded = new Set(doc.excludedStepIds);
  return session.steps.filter((s) => !excluded.has(s.id)).map((step, i) => ({ step, ref: `3.${i + 1}` }));
}

const row = (label: string, html: string | undefined): string => (html ? `<tr><th>${esc(label)}</th><td>${html}</td></tr>` : '');

function coverHtml(doc: SpikeDocument, opts: SpikeReportOptions): string {
  const hours = [hoursText(doc.hoursPlanned) && `previsto ${hoursText(doc.hoursPlanned)}`, hoursText(doc.hoursSpent) && `gasto ${hoursText(doc.hoursSpent)}`].filter(Boolean).join(' · ');
  const meta = [doc.issueKey, doc.author && `Autor: ${doc.author}`, hours && `Horas: ${hours}`].filter((v): v is string => !!v);
  return `<section class="cover">
  ${COVER_ART}
  ${opts.logo ? `<img class="cover-logo" src="${esc(opts.logo)}" alt="">` : ''}
  <div class="cover-in">
    ${opts.draft ? '<div class="draft">Rascunho</div>' : ''}
    <div class="cover-kind">Spike</div>
    <h1>${esc(doc.title)}</h1>
    <div class="cover-date">${esc(dateOnly(opts.generatedAt))}</div>
    <div class="cover-meta">${meta.map((m) => `<div>${esc(m)}</div>`).join('')}</div>
  </div>
</section>`;
}

function summaryHtml(doc: SpikeDocument, findingRef: (questionId: string) => string | undefined): string {
  const verdict = doc.verdict
    ? `<div class="verdict-box ${doc.verdict}"><div class="verdict-label">Veredito: ${esc(SPIKE_VERDICT_LABEL[doc.verdict])}</div>${doc.headline ? `<p>${multiline(doc.headline)}</p>` : ''}</div>`
    : `<div class="verdict-box unset"><div class="verdict-label">Veredito ainda não definido</div>${doc.headline ? `<p>${multiline(doc.headline)}</p>` : ''}</div>`;
  const questions = doc.questions.length
    ? `<h3>Dúvidas da issue</h3><table class="data wide"><thead><tr><th>#</th><th>Dúvida</th><th>Situação</th><th>Resposta</th><th>Seção</th></tr></thead><tbody>${doc.questions
        .map((q, i) => {
          const ref = findingRef(q.id);
          return `<tr><td class="n">${i + 1}</td><td>${multiline(q.text)}</td><td>${q.status ? `<span class="status ${q.status}">${esc(SPIKE_ANSWER_STATUS_LABEL[q.status])}</span>` : '-'}</td><td>${multiline(q.answer) || '-'}</td><td class="n">${ref ? `<a href="#achado-${ref.replace('.', '-')}">${ref}</a>` : '-'}</td></tr>`;
        })
        .join('')}</tbody></table>`
    : '';
  const decisions = doc.decisions.length
    ? `<h3>O que precisa de decisão</h3><table class="data wide"><thead><tr><th>Quem</th><th>Decisão</th></tr></thead><tbody>${doc.decisions.map((d) => `<tr><td>${esc(d.who) || '-'}</td><td>${multiline(d.text)}</td></tr>`).join('')}</tbody></table>`
    : '';
  return `<section class="summary-page" id="resumo"><h2>Resumo da conclusão</h2>${verdict}${questions}${decisions}</section>`;
}

function stepHtml(step: EvidenceStep, ref: string, images: ReadonlyMap<string, string>): string {
  const image = step.screenshot ? images.get(step.screenshot) : undefined;
  return `<section class="step ${spikeStepLines(step) > PAGE_LINES ? 'long' : 'fits'}" id="ev-${ref.replace('.', '-')}">
  <div class="step-top">
  <h3><span class="num">${ref}</span>${esc(step.title) || 'Passo sem título'}</h3>
  ${step.testData ? `<div class="field"><b>Dados de teste:</b> ${multiline(step.testData)}</div>` : ''}
  ${step.expected ? `<div class="field"><b>Esperado:</b> ${multiline(step.expected)}</div>` : ''}
  ${step.actual ? `<div class="field"><b>Obtido:</b> ${multiline(step.actual)}</div>` : ''}
  ${image ? `<span class="shot"><img src="${image}" alt="Print da evidência ${ref}"></span>` : ''}
  </div>
  ${renderBlocks(step.blocks)}
</section>`;
}

function findingHtml(finding: SpikeFinding, ref: string, doc: SpikeDocument, stepRefs: ReadonlyMap<string, string>): string {
  const questionIndex = finding.questionId ? doc.questions.findIndex((q) => q.id === finding.questionId) : -1;
  const linked = finding.stepIds.map((id) => stepRefs.get(id)).filter((r): r is string => !!r);
  const missing = finding.stepIds.length - linked.length;
  const evidence = [linked.map((r) => `<a href="#ev-${r.replace('.', '-')}">${r}</a>`).join(', '), missing > 0 ? `<span class="muted">${missing} evidência(s) ligada(s) não está(ão) mais no documento</span>` : '']
    .filter(Boolean)
    .join(' · ');
  return `<section class="finding" id="achado-${ref.replace('.', '-')}">
  <h3>${ref} ${esc(finding.title) || 'Achado sem título'} <span class="proof ${finding.proof}">${esc(SPIKE_PROOF_LABEL[finding.proof])}</span></h3>
  <table class="data wide kv"><tbody>
  ${row('Responde à dúvida', questionIndex >= 0 ? `${questionIndex + 1}. ${multiline(doc.questions[questionIndex].text)}` : undefined)}
  ${row('O que encontramos', spikeTextToHtml(finding.found))}
  ${row('Impacto para o negócio', spikeTextToHtml(finding.impact))}
  ${row('Recomendação', spikeTextToHtml(finding.recommendation))}
  ${row('Quem decide', esc(finding.decider))}
  ${row('Evidências', evidence)}
  </tbody></table>
</section>`;
}

/** Documento de Spike em HTML autocontido: capa, resumo da conclusão, sumário e as seções, nessa ordem. */
export function buildSpikeHtml(doc: SpikeDocument, session: EvidenceSession, images: ReadonlyMap<string, string>, opts: SpikeReportOptions): string {
  const steps = spikeIncludedSteps(doc, session);
  const stepRefs = new Map(steps.map(({ step, ref }) => [step.id, ref]));
  const findingRefs = doc.findings.map((f, i) => ({ finding: f, ref: `4.${i + 1}` }));
  const findingRefByQuestion = (questionId: string): string | undefined => findingRefs.find((f) => f.finding.questionId === questionId)?.ref;

  const body: Partial<Record<SpikeSectionId, string>> = {
    evidence: steps.map(({ step, ref }) => stepHtml(step, ref, images)).join('\n'),
    findings: findingRefs.map(({ finding, ref }) => findingHtml(finding, ref, doc, stepRefs)).join('\n'),
    risks: doc.risks.length
      ? `<table class="data wide"><thead><tr><th>Risco</th><th>Efeito</th><th>O que reduz</th></tr></thead><tbody>${doc.risks.map((r) => `<tr><td>${multiline(r.risk)}</td><td>${multiline(r.effect) || '-'}</td><td>${multiline(r.mitigation) || '-'}</td></tr>`).join('')}</tbody></table>`
      : '',
    nextSteps: (['conclude', 'issue'] as const)
      .map((kind) => {
        const items = doc.nextSteps.filter((n) => n.kind === kind);
        return items.length ? `<h4>${kind === 'conclude' ? 'Para concluir o Spike' : 'Para virar issue'}</h4><ol>${items.map((n) => `<li>${multiline(n.text)}</li>`).join('')}</ol>` : '';
      })
      .join('')
  };
  for (const [id, text] of Object.entries(doc.sections)) body[id as SpikeSectionId] = spikeTextToHtml(text);

  const present: SpikeSectionDef[] = SPIKE_SECTIONS.filter((def) => def.id !== 'summary' && !!body[def.id]);
  const heading = (def: SpikeSectionDef): string => `${def.number ? `${def.number}. ` : ''}${def.title}`;
  const attachments = doc.attachments.length ? `<section class="sec" id="sec-anexos"><h2>Anexos</h2><ul>${doc.attachments.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></section>` : '';
  const toc = `<section class="toc"><h2>Sumário</h2><ol>
  <li><a href="#resumo">Resumo da conclusão</a></li>
  ${present.map((def) => `<li><a href="#sec-${def.id}">${esc(heading(def))}</a></li>`).join('\n  ')}
  ${attachments ? '<li><a href="#sec-anexos">Anexos</a></li>' : ''}
</ol></section>`;

  const runningTitle = doc.title.length > 85 ? `${doc.title.slice(0, 84)}…` : doc.title;
  const generated = `Gerado pelo Hub Manager em ${opts.generatedAt.toLocaleString('pt-BR')}`;
  const footer = opts.footerText ? `${opts.footerText}  ·  ${doc.issueKey ?? ''}`.replace(/\s+·\s+$/, '') : `${generated}${doc.issueKey ? `  ·  ${doc.issueKey}` : ''}`;

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Spike${doc.issueKey ? ` ${esc(doc.issueKey)}` : ''} - ${esc(doc.title)}</title><style>${CSS}${SPIKE_CSS}${spikePageCss(runningTitle, footer)}</style></head>
<body class="spike">
${coverHtml(doc, opts)}
${summaryHtml(doc, findingRefByQuestion)}
${toc}
${present.map((def) => `<section class="sec" id="sec-${def.id}"><h2>${esc(heading(def))}</h2>\n${body[def.id]}\n</section>`).join('\n')}
${attachments}
<footer class="gen muted">${esc(generated)}</footer>
${COPY_SCRIPT}
</body></html>`;
}
