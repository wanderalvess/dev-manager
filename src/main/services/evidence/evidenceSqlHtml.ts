import { checkExpectedResult, parseEvidenceTable, type EvidenceTable, type EvidenceTableComparison } from '../../../shared/evidenceTable';
import type { EvidenceBlock } from '../../../shared/evidenceTypes';
import { esc } from './evidenceHtmlUtils';

/** Largura útil, em px, da prova no A4 e no slide; antes e depois dividem a página. */
const FULL_WIDTH = 540;
const HALF_WIDTH = 265;
const MAX_COLUMN_WIDTH = 220;
const ROW_NUMBER_WIDTH = 30;
const SHORT_TABLE_ROWS = 12;

/** Consulta larga (PCMOV tem dezenas de colunas) não cabe no A4: agrupa as colunas em tabelas empilhadas pela largura estimada do texto. */
const splitColumns = (table: EvidenceTable, width: number): number[][] => {
  const groups: number[][] = [[]];
  let used = ROW_NUMBER_WIDTH;
  table.columns.forEach((name, i) => {
    const longest = Math.max(0, ...table.rows.map((r) => r[i].length));
    const size = 16 + Math.max(name.length * 8, Math.min(longest * 6.5, MAX_COLUMN_WIDTH));
    if (used + size > width && groups[groups.length - 1].length > 0) {
      groups.push([]);
      used = ROW_NUMBER_WIDTH;
    }
    groups[groups.length - 1].push(i);
    used += size;
  });
  return groups;
};

const cellHtml = (value: string | undefined, check: EvidenceTableComparison['cells'][number][number]): string => {
  const shown = value === undefined ? '<i>ausente</i>' : value === 'NULL' ? '<i>NULL</i>' : esc(value);
  if (!check) return `<td>${shown}</td>`;
  // O texto "esperado" acompanha a cor: a divergência continua legível em impressão preto e branco.
  return check.status === 'ok' ? `<td class="ok">${shown}</td>` : `<td class="diff">${shown}<small>esperado ${esc(check.expected) || 'vazio'}</small></td>`;
};

const tableHtml = (table: EvidenceTable, comparison: EvidenceTableComparison | undefined, width: number): string => {
  const rowCount = Math.max(table.rows.length, comparison?.cells.length ?? 0);
  const groups = splitColumns(table, width);
  const split = groups.length > 1;
  const parts = groups.map((indexes) => {
    const head = `${split ? '<th>#</th>' : ''}${indexes.map((i) => `<th>${esc(table.columns[i])}</th>`).join('')}`;
    const body = Array.from({ length: rowCount }, (_, r) => {
      const cells = indexes.map((i) => cellHtml(table.rows[r]?.[i], comparison?.cells[r]?.[i])).join('');
      return `<tr>${split ? `<td class="n">${r + 1}</td>` : ''}${cells}</tr>`;
    }).join('');
    return `<table class="data${rowCount <= SHORT_TABLE_ROWS ? ' short' : ''}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  });
  return `<div class="tabwrap">${parts.join('')}${table.note ? `<div class="muted">${esc(table.note)}</div>` : ''}</div>`;
};

/** Resultado da consulta em tabela, com o esperado conferido célula a célula; texto que não é tabela continua como está. */
export function renderSqlResult(block: EvidenceBlock): string {
  if (!block.response) return '';
  const check = checkExpectedResult(block.expected, block.response);
  const table = check?.table ?? parseEvidenceTable(block.response);
  const summary = check
    ? `<div class="compare ${check.ok ? 'ok' : 'diff'}"><b>${check.ok ? 'Confere com o esperado' : 'Diferente do esperado'}</b>${check.comparison ? ` · ${check.comparison.matched} de ${check.comparison.checked} valores conferem` : ''}${check.ok ? '' : `<br>${esc(check.detail)}`}</div>`
    : '';
  const result = table ? tableHtml(table, check?.comparison, block.phase === 'single' ? FULL_WIDTH : HALF_WIDTH) : `<pre>${esc(block.response)}</pre>`;
  return `<div class="lbl">Resultado</div>${summary}${result}`;
}
