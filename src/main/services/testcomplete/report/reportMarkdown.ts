import type { ReportBlock, TestCompleteReport } from '../../../../shared/testCompleteReportTypes';

/**
 * O texto do log aparece como texto: sem escapar, `|` quebra a tabela, `<b>` vira HTML e `[x](…)` vira link.
 * O `_` no meio da palavra fica como está, para nome de campo continuar legível no arquivo.
 */
const escapeText = (value: string): string =>
  value
    .replace(/[\\`*[\]|]/g, '\\$&')
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const inline = (value: string): string => escapeText(value.replace(/\s+/g, ' ').trim());
const cell = (value: string): string =>
  value.split(/\r\n|\r|\n/).map(inline).filter(Boolean).join('<br>');
const row = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;

/** A cerca é maior que qualquer sequência de crases do próprio texto, para ele não fechar o bloco. */
function fenced(code: string): string {
  const fence = '`'.repeat(Math.max(3, ...(code.match(/`+/g) ?? []).map((run) => run.length + 1)));
  return `${fence}sql\n${code}\n${fence}`;
}

function renderBlock(block: ReportBlock): string {
  switch (block.kind) {
    case 'section':
      return `## ${inline(block.title)}`;
    case 'subsection':
      return `### ${inline(block.title)}`;
    case 'step':
      return `#### ${inline(block.title)}`;
    case 'code':
      return `${inline(block.title)}:\n\n${fenced(block.code)}`;
    case 'text':
      return inline(block.text);
    case 'list':
      return block.items.map((item) => `- ${inline(item)}`).join('\n');
    case 'table':
      return [
        row(block.columns.map((column) => inline(column.title))),
        row(block.columns.map((column) => (column.numeric ? '---:' : '---'))),
        ...block.rows.map((cells) => row(cells.map(cell)))
      ].join('\n');
  }
}

export const renderReportMarkdown = (report: TestCompleteReport): string =>
  `${[`# ${inline(report.title)}`, ...report.blocks.map(renderBlock)].join('\n\n')}\n`;
