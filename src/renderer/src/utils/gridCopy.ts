import { quoteIdentifier } from '../../../shared/sqlIdentifierUtils';
import { toSqlLiteral, type LiteralContext } from '../../../shared/sqlLiteral';
import type { GridFormat } from './gridCellText';

type Row = Record<string, unknown>;

/** Só as linhas e colunas selecionadas. */
export interface GridBlock {
  rows: Row[];
  columns: string[];
}

const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

/** Tab e quebra de linha dentro do valor desmontariam o bloco: vão entre aspas, como o Excel faz. */
const blockCell = (text: string): string => (/[\t\r\n]/.test(text) || text.startsWith('"') ? `"${text.replace(/"/g, '""')}"` : text);

/** Bloco separado por tabulação, com os valores como aparecem na grade. */
export function blockToText({ rows, columns }: GridBlock, format: GridFormat): string {
  return rows.map((row) => columns.map((c) => blockCell(format.text(c, row[c]))).join('\t')).join('\r\n');
}

/** Para colar no Excel em português: cabeçalho e vírgula decimal. Com ponto, o Excel lê `12.5` como texto ou como data. */
export function blockToExcel({ rows, columns }: GridBlock, format: GridFormat, isNumeric: (column: string) => boolean): string {
  const lines = rows.map((row) =>
    columns
      .map((c) => {
        const text = format.text(c, row[c]);
        return blockCell(isNumeric(c) && PLAIN_NUMBER.test(text) ? text.replace('.', ',') : text);
      })
      .join('\t')
  );
  return [columns.map(blockCell).join('\t'), ...lines].join('\r\n');
}

/** O Oracle recusa mais de 1000 itens num IN (ORA-01795): a lista é quebrada em vários, ligados por OR. */
const MAX_IN_ITEMS = 1000;

export interface InCondition {
  sql: string;
  /** Valores diferentes que entraram na lista. */
  count: number;
  /** Havia NULL na seleção: ele nunca casa num IN e ficou de fora. */
  hasNull: boolean;
}

/** `COLUNA IN (...)` com os valores diferentes da coluna; null quando não há nenhum. */
export function columnToInCondition(column: string, values: unknown[], type: string | undefined, ctx: LiteralContext): InCondition | null {
  const items = [...new Set(values.filter((v) => v !== null && v !== undefined).map((v) => toSqlLiteral(v, type, ctx)))];
  if (items.length === 0) return null;
  const name = quoteIdentifier(column, ctx.dialect);
  const size = ctx.dialect === 'oracle' ? MAX_IN_ITEMS : items.length;
  const parts: string[] = [];
  for (let i = 0; i < items.length; i += size) parts.push(`${name} IN (${items.slice(i, i + size).join(', ')})`);
  return {
    sql: parts.length > 1 ? `(${parts.join('\n OR ')})` : parts[0],
    count: items.length,
    hasNull: values.some((v) => v === null || v === undefined)
  };
}
