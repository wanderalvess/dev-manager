import type { ReportBlock, TestCompleteReport } from './reportBlocks';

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

function renderBlock(block: ReportBlock): string {
  switch (block.kind) {
    case 'section':
      return `## ${inline(block.title)}`;
    case 'subsection':
      return `### ${inline(block.title)}`;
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
