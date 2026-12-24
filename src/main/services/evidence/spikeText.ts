import { esc } from './evidenceHtmlUtils';

/**
 * Texto das seções do Spike para HTML. Aceita um subconjunto pequeno de Markdown, que é o que o dev já usa
 * ao escrever a análise: parágrafos, listas com "- ", "### subtítulo", bloco de código com ``` e tabela com "|".
 * Tudo é escapado antes; nenhuma marcação HTML do texto original sobrevive.
 */

const inline = (raw: string): string =>
  esc(raw)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

const isTableRow = (line: string): boolean => /^\s*\|.*\|\s*$/.test(line);
const isTableDivider = (line: string): boolean => /^\s*\|[\s:|-]+\|\s*$/.test(line) && line.includes('-');
const cells = (line: string): string[] =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());

const table = (rows: string[]): string => {
  const hasHead = rows.length > 1 && isTableDivider(rows[1]);
  const body = (hasHead ? rows.slice(2) : rows).filter((r) => !isTableDivider(r));
  const tr = (line: string, tag: 'th' | 'td'): string => `<tr>${cells(line).map((c) => `<${tag}>${inline(c)}</${tag}>`).join('')}</tr>`;
  return `<table class="data">${hasHead ? `<thead>${tr(rows[0], 'th')}</thead>` : ''}<tbody>${body.map((r) => tr(r, 'td')).join('')}</tbody></table>`;
};

export function spikeTextToHtml(text: string | undefined): string {
  if (!text?.trim()) return '';
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let paragraph: string[] = [];
  const flush = (): void => {
    if (paragraph.length) out.push(`<p>${paragraph.map(inline).join('<br>')}</p>`);
    paragraph = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !/^\s*```/.test(lines[i]); i++) code.push(lines[i]);
      out.push(`<pre class="code-text${code.length > 45 ? ' long' : ''}">${esc(code.join('\n'))}</pre>`);
    } else if (isTableRow(line)) {
      flush();
      const rows = [line];
      while (i + 1 < lines.length && isTableRow(lines[i + 1])) rows.push(lines[++i]);
      out.push(table(rows));
    } else if (/^\s*[-*]\s+/.test(line)) {
      flush();
      const items = [line];
      while (i + 1 < lines.length && /^\s*[-*]\s+/.test(lines[i + 1])) items.push(lines[++i]);
      out.push(`<ul>${items.map((item) => `<li>${inline(item.replace(/^\s*[-*]\s+/, ''))}</li>`).join('')}</ul>`);
    } else if (/^#{1,4}\s+/.test(line)) {
      flush();
      out.push(`<h4>${inline(line.replace(/^#{1,4}\s+/, ''))}</h4>`);
    } else if (!line.trim()) {
      flush();
    } else {
      paragraph.push(line.trim());
    }
  }
  flush();
  return out.join('\n');
}
