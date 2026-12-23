import type { TestCompleteCounts } from '../../../../shared/testCompleteAnalysis';
import { STATUS_LABEL } from '../../../../shared/testCompleteText';
import type { TestCompleteStatus } from '../../../../shared/testCompleteTypes';
import { esc } from '../../evidence/evidenceHtmlUtils';
import type { ReportBlock, ReportColumn, TestCompleteReport } from '../../../../shared/testCompleteReportTypes';
import { REPORT_STYLE } from './reportStyle';

const STATUSES: TestCompleteStatus[] = ['passed', 'warning', 'failed', 'other'];
const lines = (value: string): string => value.split(/\r\n|\r|\n/).map(esc).join('<br>');
const cellClass = ({ numeric, short }: ReportColumn): string => (numeric ? ' class="n"' : short ? ' class="s"' : '');

function bar(counts: TestCompleteCounts, max: number): string {
  const shown = STATUSES.filter((status) => counts[status] > 0);
  const label = esc(shown.map((status) => `${STATUS_LABEL[status]}: ${counts[status]}`).join(' · '));
  const parts = shown.map((status) => `<i class="${status}" style="flex-grow:${counts[status]}"></i>`).join('');
  return `<td class="bar"><div role="img" aria-label="${label}" title="${label}" style="width:${max ? (counts.total / max) * 100 : 0}%">${parts}</div></td>`;
}

function legend(counts: readonly TestCompleteCounts[]): string {
  const used = STATUSES.filter((status) => status !== 'other' || counts.some((c) => c.other > 0));
  return `<p class="legend">${used.map((status) => `<span><i class="${status}"></i>${STATUS_LABEL[status]}</span>`).join('')}</p>`;
}

function table({ columns, rows, counts }: Extract<ReportBlock, { kind: 'table' }>): string {
  const max = Math.max(0, ...(counts ?? []).map((c) => c.total));
  const [first, ...rest] = columns.map((column) => `<th scope="col"${cellClass(column)}>${esc(column.title)}</th>`);
  const head = `<tr>${first}${counts ? '<th scope="col">Resultado</th>' : ''}${rest.join('')}</tr>`;
  const body = rows.map((cells, r) => {
    const [start, ...others] = cells.map((value, c) => `<td${cellClass(columns[c])}>${lines(value)}</td>`);
    return `<tr>${start}${counts ? bar(counts[r], max) : ''}${others.join('')}</tr>`;
  });
  return `${counts ? legend(counts) : ''}<div class="scroll"><table><thead>${head}</thead><tbody>\n${body.join('\n')}\n</tbody></table></div>`;
}

function renderBlock(block: ReportBlock, sectionId: () => string): string {
  switch (block.kind) {
    case 'section':
      return `<h2 id="${sectionId()}">${esc(block.title)}</h2>`;
    case 'subsection':
      return `<h3>${esc(block.title)}</h3>`;
    case 'step':
      return `<h4>${esc(block.title)}</h4>`;
    case 'code':
      return `<p class="code-title">${esc(block.title)}</p><pre><code>${esc(block.code)}</code></pre>`;
    case 'text':
      return `<p>${lines(block.text)}</p>`;
    case 'list':
      return `<ul>${block.items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`;
    case 'table':
      return table(block);
  }
}

/** Um arquivo só, sem script nem recurso externo: abre sem internet, e a CSP impede qualquer coisa vinda do log de rodar. */
export function renderReportHtml(report: TestCompleteReport): string {
  const sections = report.blocks.flatMap((block) => (block.kind === 'section' ? [block.title] : []));
  let next = 0;
  const body = report.blocks.map((block) => renderBlock(block, () => `s${++next}`));
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(report.title)}</title>
<style>${REPORT_STYLE}</style>
</head>
<body>
<h1>${esc(report.title)}</h1>
<nav>${sections.map((title, i) => `<a href="#s${i + 1}">${esc(title)}</a>`).join('')}</nav>
${body.join('\n')}
</body>
</html>
`;
}
