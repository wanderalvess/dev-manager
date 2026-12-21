import { applyReportOptions, type EvidenceReportOptions } from '../../../shared/evidenceReportOptions';
import {
  BLOCK_KIND_LABEL,
  LINK_KIND_LABEL,
  PHASE_LABEL,
  RESULT_LABEL,
  formatResultCounts,
  groupBlocks,
  maskSecretHeaders,
  normalizeLinkUrl,
  summarizeEvidence,
  type EvidenceBlock,
  type EvidenceLink,
  type EvidenceMarker,
  type EvidenceReportLayout,
  type EvidenceSession,
  type EvidenceStep
} from '../../../shared/evidenceTypes';

const esc = (value: string | undefined): string =>
  (value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const multiline = (value: string | undefined): string => esc(value).replace(/\r?\n/g, '<br>');

/** Objetivo e pré-condição do caso de teste no cabeçalho; somem quando vazios. */
const caseInfoHtml = (session: EvidenceSession): string =>
  [
    session.objective ? `<div style="grid-column:1/-1"><b>Objetivo:</b> ${multiline(session.objective)}</div>` : '',
    session.precondition ? `<div style="grid-column:1/-1"><b>Pré-condição:</b> ${multiline(session.precondition)}</div>` : ''
  ]
    .filter(Boolean)
    .join('\n  ');

/** Links da evidência já revalidados (o session.json pode ter sido editado à mão): só http(s) vira link clicável. */
const validLinks = (session: EvidenceSession): EvidenceLink[] =>
  (session.links ?? []).flatMap((l) => {
    const url = normalizeLinkUrl(l.url);
    return url ? [{ ...l, url }] : [];
  });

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
  const links = validLinks(session);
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

const CSS = `
  *{box-sizing:border-box}body{font-family:Segoe UI,Arial,sans-serif;color:#1f2937;margin:0;padding:24px;background:#fff}
  h1{margin:0 0 4px;font-size:22px}h2{font-size:16px;margin:0 0 6px}.muted{color:#6b7280;font-size:12px}
  .meta{display:grid;grid-template-columns:repeat(2,1fr);gap:4px 24px;margin:12px 0;font-size:13px}
  .verdict{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600;color:#fff}
  .passed{background:#15803d}.failed{background:#b91c1c}.blocked{background:#b45309}.pending{background:#6b7280}
  @page{size:A4;margin:12mm}
  .step{border:1px solid #e5e7eb;border-radius:8px;padding:12px;margin:12px 0}
  .step h2{break-after:avoid;page-break-after:avoid}
  .step img{max-width:100%;border:1px solid #e5e7eb;border-radius:4px}
  .attention{margin:8px 0;padding:8px 12px;border-radius:8px;font-size:13px;border:1px solid #e5e7eb;border-left:4px solid #6b7280;break-inside:avoid}
  .attention.failed{border-left-color:#b91c1c;background:#fef2f2}.attention.blocked{border-left-color:#b45309;background:#fffbeb}.attention.pending{background:#f9fafb;color:#111827}.attention ul{margin:4px 0 0;padding-left:20px}.attention a{color:inherit}
  .shot,.shot img{break-inside:avoid;page-break-inside:avoid}
  .shot img{max-height:240mm;object-fit:contain}
  /* Grid não quebra entre páginas no Chromium: um bloco grande ia inteiro para a página seguinte e deixava um vazio. */
  @media print{body{padding:0}.step{break-inside:auto}.pair.one{display:block}.block{break-inside:avoid}.step-top{break-inside:avoid;page-break-inside:avoid}}
  .field{font-size:13px;margin:4px 0}.field b{color:#374151}
  table.summary{border-collapse:collapse;margin:8px 0;font-size:13px}table.summary td{padding:2px 14px 2px 0}
  .shot{position:relative;display:inline-block;max-width:100%;margin-top:8px}.shot img{display:block}
  .mark{position:absolute;width:30px;height:30px;transform:translate(-50%,-50%);border:3px solid #dc2626;background:rgba(220,38,38,.15);border-radius:50%}
  .blocks{margin-top:10px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0;align-items:start}.pair.one{grid-template-columns:1fr}
  .block{border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;min-width:0}
  .block-head{break-after:avoid;page-break-after:avoid;display:flex;gap:8px;align-items:center;background:#f3f4f6;padding:5px 8px;font-size:12px;font-weight:600}
  .tag{background:#1f2937;color:#fff;border-radius:4px;padding:0 6px;font-size:11px}.tag.before{background:#b45309}.tag.after{background:#15803d}
  .block-meta{padding:3px 8px;font-size:11px;color:#6b7280;border-bottom:1px solid #e5e7eb}
  .block pre{margin:0;padding:8px;font:11px/1.45 Consolas,Menlo,monospace;white-space:pre-wrap;word-break:break-word}
  .block pre+pre{border-top:1px dashed #d1d5db}.block .lbl{padding:4px 8px 0;font-size:10px;color:#6b7280;text-transform:uppercase}
`;

const SLIDES_CSS = `
  @page{size:A4 landscape;margin:0}body{padding:0;background:#e5e7eb}
  /* 1mm a menos que a página: com altura exata o arredondamento empurra o fim do slide para uma página em branco. */
  .slide{width:297mm;height:209mm;padding:14mm 16mm;background:#fff;page-break-after:always;break-after:page;overflow:hidden;display:flex;flex-direction:column;gap:8px;margin:0 auto}
  .slide h1{font-size:30px}.slide h2{font-size:22px}.slide .step{border:0;padding:0;margin:0}
  .slide .cols{display:grid;grid-template-columns:1fr 1.4fr;gap:16px;flex:1;min-height:0}
  .slide img{max-height:140mm;object-fit:contain}.slide .pair{grid-template-columns:1fr 1fr}.slide .block pre{font-size:10px;max-height:60mm;overflow:hidden}
  .slide:last-of-type{break-after:auto;page-break-after:auto}
  .slide.cover{justify-content:center}.slide.cover h1{font-size:38px}
  @media screen{.slide{margin:12px auto;box-shadow:0 1px 6px rgba(0,0,0,.2)}}
`;

/** Print do passo; se houve clique, desenha um anel vermelho na posição dele. */
const shot = (image: string, n: number, marker: EvidenceMarker | undefined): string => {
  const ring = marker
    ? `<span class="mark" style="left:${(marker.x * 100).toFixed(2)}%;top:${(marker.y * 100).toFixed(2)}%"></span>`
    : '';
  return `<span class="shot"><img src="${image}" alt="Print do passo ${n}">${ring}</span>`;
};

/** Deixa legível o JSON da prova de API: formata e desaninha o `body` que veio como texto JSON escapado. */
export const prettyApiText = (text: string | undefined): string | undefined => {
  if (!text) return text;
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      if (typeof obj.body === 'string') {
        try {
          obj.body = JSON.parse(obj.body);
        } catch {
          // body não é JSON: fica como texto.
        }
      }
      delete obj.isJson;
    }
    return JSON.stringify(parsed, null, 2);
  } catch {
    return text;
  }
};

const renderBlock = (block: EvidenceBlock, phase: keyof typeof PHASE_LABEL): string => {
  const requestLabel = block.kind === 'sql' ? 'Consulta' : 'Requisição';
  const responseLabel = block.kind === 'sql' ? 'Resultado' : 'Resposta';
  // Requisição digitada ou colada à mão pode ter credencial em claro: mascara antes de ir para o relatório.
  if (block.kind === 'api') block = { ...block, request: maskSecretHeaders(prettyApiText(block.request)), response: prettyApiText(block.response) };
  const body =
    block.kind === 'text'
      ? `<pre>${esc(block.response)}</pre>`
      : `${block.request ? `<div class="lbl">${requestLabel}</div><pre>${esc(block.request)}</pre>` : ''}${block.response ? `<div class="lbl">${responseLabel}</div><pre>${esc(block.response)}</pre>` : ''}`;
  const meta = [block.meta, block.environment ? `ambiente ${block.environment}` : ''].filter(Boolean).join(' · ');
  const checks = block.verdict
    ? `<div class="lbl">Regras: ${block.verdict.passed ? 'aprovado' : 'reprovado'}</div><pre>${esc(block.verdict.results.map((r) => `${r.ok ? '[OK]' : '[FALHOU]'} ${r.rule} (${r.detail})`).join('\n'))}</pre>`
    : '';
  return `<div class="block"><div class="block-head"><span class="tag ${phase}">${esc(PHASE_LABEL[phase])}</span><span class="tag">${BLOCK_KIND_LABEL[block.kind]}</span>${esc(block.title)}</div>${meta ? `<div class="block-meta">${esc(meta)}</div>` : ''}${body}${checks}</div>`;
};

const renderBlocks = (blocks: EvidenceSession['steps'][number]['blocks']): string => {
  const rows = groupBlocks(blocks);
  if (rows.length === 0) return '';
  const html = rows
    .map((row) => {
      const cells = [row.before && renderBlock(row.before, 'before'), row.after && renderBlock(row.after, 'after'), row.single && renderBlock(row.single, 'single')].filter(Boolean);
      return `<div class="pair${cells.length === 1 ? ' one' : ''}">${cells.join('')}</div>`;
    })
    .join('');
  return `<div class="blocks">${html}</div>`;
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
  <h2>${i + 1}. ${esc(step.title) || 'Passo sem título'}${statusBadge}</h2>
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
<h1>${esc(session.title || session.task)}</h1>
<div class="muted">${esc(kind)} · gerado pelo Hub Manager em ${esc(formatDate(new Date().toISOString()))}</div>
${metaHtml}
${summaryHtml}
${steps || '<p class="muted">Nenhum passo registrado.</p>'}
${videos}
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
  <h2>${i + 1}. ${esc(step.title) || 'Passo sem título'}${statusBadge}</h2>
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
</body></html>`;
}

const JIRA_BLOCK_MAX_CHARS = 1500;

/** Bloco {code} do Jira, cortado para o comentário não ficar gigante (o relatório anexo tem o conteúdo completo). */
const jiraCode = (label: string, content: string | undefined): string[] => {
  const body = content?.trim();
  if (!body) return [];
  const cut = body.length > JIRA_BLOCK_MAX_CHARS ? `${body.slice(0, JIRA_BLOCK_MAX_CHARS)}\n… (continua no relatório anexo)` : body;
  return [`_${label}_`, `{code}`, cut.replace(/\{code\}/g, '{ code }'), '{code}'];
};

/** Comentário em wiki markup do Jira Server (REST v2), com o resumo e a lista do que foi anexado. */
export function buildJiraComment(session: EvidenceSession, attached: readonly string[]): string {
  const summary = summarizeEvidence(session.steps);
  const qa = session.kind === 'qa';
  const kind = qa ? 'Evidência de teste' : 'Evidência de desenvolvimento';
  const clean = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();
  const lines = [
    `*${kind}* - ${clean(session.title || session.task)}`,
    qa
      ? `Resultado: *${RESULT_LABEL[summary.verdict]}* (${formatResultCounts(summary)})`
      : `${summary.total} ${summary.total === 1 ? 'passo registrado' : 'passos registrados'}`
  ];
  if (session.environment) lines.push(`Ambiente: ${clean(session.environment)}`);
  if (session.objective) lines.push(`Objetivo: ${clean(session.objective)}`);
  if (session.precondition) lines.push(`Pré-condição: ${clean(session.precondition)}`);
  if (session.checklist?.length) {
    const done = session.checklist.filter((c) => c.done).length;
    lines.push(`Checklist de entrega (${done}/${session.checklist.length}):`);
    // (/) e (x) são os ícones de certo/errado do Jira.
    for (const c of session.checklist) lines.push(`* ${c.done ? '(/)' : '(x)'} ${clean(c.label)}`);
    lines.push('');
  }
  const links = validLinks(session);
  if (links.length) {
    lines.push('Links:');
    for (const l of links) {
      // [rótulo|url] é o link do Jira; colchetes e barra no rótulo quebrariam a marcação.
      const label = (l.label ?? '').replace(/[[\]|]/g, ' ').replace(/\s+/g, ' ').trim();
      lines.push(`* ${LINK_KIND_LABEL[l.kind] ?? LINK_KIND_LABEL.other}: ${label ? `[${label}|${l.url}]` : `[${l.url}]`}`);
    }
    lines.push(''); // separa a lista de links da lista numerada dos passos
  }
  session.steps.forEach((step, i) => {
    lines.push(`# ${clean(step.title) || `Passo ${i + 1}`}${qa ? ` - ${RESULT_LABEL[step.result]}` : ''}${step.bugKey ? ` (bug ${step.bugKey})` : ''}`);
  });
  const withBlocks = session.steps.filter((s) => s.blocks?.length);
  if (withBlocks.length) {
    lines.push('', 'h4. Provas');
    for (const step of withBlocks) {
      lines.push(`*${clean(step.title)}*`);
      for (const block of step.blocks ?? []) {
        const head = [PHASE_LABEL[block.phase], BLOCK_KIND_LABEL[block.kind], block.title && clean(block.title), block.meta && clean(block.meta)].filter(Boolean).join(' - ');
        lines.push(`_${head}_`);
        if (block.kind === 'text') lines.push(...jiraCode('Conteúdo', block.response));
        else lines.push(...jiraCode(block.kind === 'sql' ? 'Consulta' : 'Requisição', block.kind === 'api' ? maskSecretHeaders(block.request) : block.request), ...jiraCode(block.kind === 'sql' ? 'Resultado' : 'Resposta', block.response));
      }
    }
  }
  if (attached.length) lines.push('', `Anexos: ${attached.map((a) => `[^${a}]`).join(', ')}`);
  return lines.join('\n');
}
