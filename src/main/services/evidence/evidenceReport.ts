import { applyReportOptions, type EvidenceReportOptions } from '../../../shared/evidenceReportOptions';
import {
  LINK_KIND_LABEL,
  RESULT_LABEL,
  summarizeEvidence,
  type EvidenceMarker,
  type EvidenceReportLayout,
  type EvidenceSession,
  type EvidenceStep
} from '../../../shared/evidenceTypes';
import { renderBlocks } from './evidenceBlockHtml';
import { esc } from './evidenceHtmlUtils';
import { validEvidenceLinks } from './evidenceLinks';
import { COPY_SCRIPT, CSS, SLIDES_CSS } from './evidenceReportStyles';

const multiline = (value: string | undefined): string => esc(value).replace(/\r?\n/g, '<br>');

/** Objetivo e pré-condição do caso de teste no cabeçalho; somem quando vazios. */
const caseInfoHtml = (session: EvidenceSession): string =>
  [
    session.objective ? `<div style="grid-column:1/-1"><b>Objetivo:</b> ${multiline(session.objective)}</div>` : '',
    session.precondition ? `<div style="grid-column:1/-1"><b>Pré-condição:</b> ${multiline(session.precondition)}</div>` : ''
  ]
    .filter(Boolean)
    .join('\n  ');

/** Checklist de entrega no cabeçalho: o que o dev conferiu (☑) e o que ficou de fora (☐). */
const renderChecklist = (session: EvidenceSession): string => {
  const items = session.checklist ?? [];
  if (!items.length) return '';
  const done = items.filter((c) => c.done).length;
  const li = items.map((c) => `<li style="list-style:none">${c.done ? '&#9745;' : '&#9744;'} ${esc(c.label)}</li>`).join('');
  return `<div style="grid-column:1/-1"><b>Checklist de entrega (${done}/${items.length}):</b><ul style="margin:2px 0 0;padding-left:4px">${li}</ul></div>`;
};

/** Vídeo e bug do passo: o PDF não toca vídeo, então diz qual arquivo procurar na pasta. */
const stepExtras = (step: EvidenceStep): string =>
  `${step.video ? `<div class="field"><b>Vídeo:</b> ${esc(step.video)} <span class="muted">(na pasta da evidência)</span></div>` : ''}${step.bugKey ? `<div class="field"><b>Bug:</b> ${esc(step.bugKey)}</div>` : ''}`;

const renderLinks = (session: EvidenceSession): string => {
  const links = validEvidenceLinks(session);
  if (links.length === 0) return '';
  const items = links
    .map((l) => `<li><b>${esc(LINK_KIND_LABEL[l.kind] ?? LINK_KIND_LABEL.other)}${l.label ? `: ${esc(l.label)}` : ''}</b> <a href="${esc(l.url)}" rel="noopener noreferrer">${esc(l.url)}</a></li>`)
    .join('');
  return `<div style="grid-column:1/-1"><b>Links:</b><ul style="margin:2px 0 0;padding-left:18px">${items}</ul></div>`;
};

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('pt-BR');
};

/** Print do passo; se houve clique, desenha um anel vermelho na posição dele. */
const shot = (image: string, n: number, marker: EvidenceMarker | undefined): string => {
  const ring = marker
    ? `<span class="mark" style="left:${(marker.x * 100).toFixed(2)}%;top:${(marker.y * 100).toFixed(2)}%"></span>`
    : '';
  return `<span class="shot"><img src="${image}" alt="Print do passo ${n}">${ring}</span>`;
};

/** Evidência de desenvolvimento não tem aprovado/reprovado: o resumo é só a contagem de passos. */
const summaryTable = (summary: ReturnType<typeof summarizeEvidence>, qa: boolean): string =>
  qa
    ? `<table class="summary"><tr><td>Passos: <b>${summary.total}</b></td><td>Aprovados: <b>${summary.passed}</b></td><td>Reprovados: <b>${summary.failed}</b></td>${summary.blocked ? `<td>Bloqueados: <b>${summary.blocked}</b></td>` : ''}<td>Pendentes: <b>${summary.pending}</b></td></tr></table>`
    : `<table class="summary"><tr><td>Passos: <b>${summary.total}</b></td></tr></table>`;

/** Passos reprovados, bloqueados e pendentes logo abaixo do resumo, para quem revisa ver primeiro o que precisa de atenção (só em teste). */
const attentionHtml = (session: EvidenceSession, qa: boolean, linked: boolean): string => {
  if (!qa) return '';
  const group = (result: 'failed' | 'blocked' | 'pending', title: string): string => {
    const items = session.steps
      .map((step, i) => ({ step, n: i + 1 }))
      .filter(({ step }) => step.result === result)
      .map(({ step, n }) => {
        const label = `${n}. ${esc(step.title) || 'Passo sem título'}`;
        return `<li>${linked ? `<a href="#passo-${n}">${label}</a>` : label}</li>`;
      });
    return items.length ? `<div class="attention ${result}"><b>${title} (${items.length})</b><ul>${items.join('')}</ul></div>` : '';
  };
  return `${group('failed', 'Reprovados')}${group('blocked', 'Bloqueados')}${group('pending', 'Pendentes')}`;
};

/** Relatório HTML autocontido (imagens embutidas): dá para abrir, imprimir em PDF ou anexar como está. */
export function buildEvidenceHtml(
  rawSession: EvidenceSession,
  images: ReadonlyMap<string, string>,
  layout: EvidenceReportLayout = 'document',
  options?: EvidenceReportOptions
): string {
  const resolved = applyReportOptions(rawSession, options);
  const { session, includeMeta, includeSummary, includeStepStatus, includeVideos } = resolved;
  if (layout === 'slides') return buildSlidesHtml(session, images, { includeMeta, includeSummary, includeStepStatus, includeVideos });
  const summary = summarizeEvidence(session.steps);
  const qa = session.kind === 'qa';
  const kind = qa ? 'Evidência de teste' : 'Evidência de desenvolvimento';

  const steps = session.steps
    .map((step, i) => {
      const image = step.screenshot ? images.get(step.screenshot) : undefined;
      const statusBadge = includeStepStatus ? ` <span class="verdict ${step.result}">${RESULT_LABEL[step.result]}</span>` : '';
      return `<section class="step" id="passo-${i + 1}">
  <div class="step-top">
  <h2><span class="num">${i + 1}</span>${esc(step.title) || 'Passo sem título'}${statusBadge}</h2>
  <div class="muted">${esc(formatDate(step.createdAt))}</div>
  ${step.testData ? `<div class="field"><b>Dados de teste:</b> ${multiline(step.testData)}</div>` : ''}
  ${step.expected ? `<div class="field"><b>Esperado:</b> ${multiline(step.expected)}</div>` : ''}
  ${step.actual ? `<div class="field"><b>Obtido:</b> ${multiline(step.actual)}</div>` : ''}
  ${stepExtras(step)}
  ${image ? shot(image, i + 1, step.marker) : ''}
  </div>
  ${renderBlocks(step.blocks)}
</section>`;
    })
    .join('\n');

  const metaHtml = includeMeta
    ? `<div class="meta">
  <div><b>Tarefa:</b> ${esc(session.task) || '-'}</div>
  ${qa ? `<div><b>Resultado:</b> <span class="verdict ${summary.verdict}">${RESULT_LABEL[summary.verdict]}</span></div>` : ''}
  <div><b>Responsável:</b> ${esc(session.tester) || '-'}</div>
  <div><b>Início:</b> ${esc(formatDate(session.createdAt))}</div>
  <div style="grid-column:1/-1"><b>Ambiente:</b> ${multiline(session.environment) || '-'}</div>
  ${caseInfoHtml(session)}
  ${renderLinks(session)}
  ${renderChecklist(session)}
</div>`
    : '';

  const summaryHtml = includeSummary
    ? `${summaryTable(summary, qa)}${attentionHtml(session, qa, true)}`
    : '';

  const videos =
    includeVideos && session.videos.length
      ? `<h2>Gravações</h2><ul>${session.videos.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>`
      : '';

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(session.task || session.title)} - ${esc(kind)}</title><style>${CSS}</style></head>
<body>
<header class="banner"><h1>${esc(session.title || session.task)}</h1>
<div class="muted">${esc(kind)} · gerado pelo Hub Manager em ${esc(formatDate(new Date().toISOString()))}</div></header>
${metaHtml}
${summaryHtml}
${steps || '<p class="muted">Nenhum passo registrado.</p>'}
${videos}
${COPY_SCRIPT}
</body></html>`;
}

/** Apresentação: capa, um slide por passo (print + provas) e fechamento. Em PDF sai paisagem, uma página por slide. */
function buildSlidesHtml(
  session: EvidenceSession,
  images: ReadonlyMap<string, string>,
  flags: { includeMeta: boolean; includeSummary: boolean; includeStepStatus: boolean; includeVideos: boolean }
): string {
  const summary = summarizeEvidence(session.steps);
  const qa = session.kind === 'qa';
  const kind = qa ? 'Evidência de teste' : 'Evidência de desenvolvimento';
  const coverMeta = flags.includeMeta
    ? `<div class="meta"><div><b>Tarefa:</b> ${esc(session.task) || '-'}</div>${qa ? `<div><b>Resultado:</b> <span class="verdict ${summary.verdict}">${RESULT_LABEL[summary.verdict]}</span></div>` : ''}
  <div><b>Responsável:</b> ${esc(session.tester) || '-'}</div><div><b>Data:</b> ${esc(formatDate(session.createdAt))}</div>
  <div style="grid-column:1/-1"><b>Ambiente:</b> ${multiline(session.environment) || '-'}</div>
  ${caseInfoHtml(session)}
  ${renderLinks(session)}
  ${renderChecklist(session)}</div>`
    : '';
  const cover = `<section class="slide cover">
  <div class="muted">${esc(kind)}</div>
  <h1>${esc(session.title || session.task)}</h1>
  ${coverMeta}
</section>`;

  const slides = session.steps
    .map((step, i) => {
      const image = step.screenshot ? images.get(step.screenshot) : undefined;
      const text = `${step.testData ? `<div class="field"><b>Dados de teste:</b> ${multiline(step.testData)}</div>` : ''}${step.expected ? `<div class="field"><b>Esperado:</b> ${multiline(step.expected)}</div>` : ''}${step.actual ? `<div class="field"><b>Obtido:</b> ${multiline(step.actual)}</div>` : ''}${stepExtras(step)}`;
      const blocks = renderBlocks(step.blocks);
      const visual = image ? shot(image, i + 1, step.marker) : blocks;
      const statusBadge = flags.includeStepStatus ? ` <span class="verdict ${step.result}">${RESULT_LABEL[step.result]}</span>` : '';
      return `<section class="slide step">
  <h2><span class="num">${i + 1}</span>${esc(step.title) || 'Passo sem título'}${statusBadge}</h2>
  <div class="cols"><div>${text}${image ? blocks : ''}</div><div>${visual}</div></div>
</section>`;
    })
    .join('\n');

  const closing = flags.includeSummary
    ? `<section class="slide cover">
  <h1>Resumo</h1>
  ${summaryTable(summary, qa)}
  ${attentionHtml(session, qa, false)}
  ${qa ? `<p><span class="verdict ${summary.verdict}">${RESULT_LABEL[summary.verdict]}</span></p>` : ''}
  ${flags.includeVideos && session.videos.length ? `<p class="muted">Gravações: ${session.videos.map(esc).join(', ')}</p>` : ''}
</section>`
    : '';

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(session.task || session.title)} - apresentação</title><style>${CSS}${SLIDES_CSS}</style></head>
<body>
${cover}
${slides}
${closing}
${COPY_SCRIPT}
</body></html>`;
}
