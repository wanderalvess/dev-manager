import type { DbImportColumn } from '../../../../shared/databaseImportTypes';
import { columnFamily, parseDateText, type LiteralContext } from '../../../../shared/sqlLiteral';
import type { TableColumnInfo } from '../../../../shared/types';
import { fieldProblem, fieldToSql, isRequiredColumn, type RecordColumn } from '../recordForm';
import { isEmptyCell, type Cell, type SheetRow, type SheetTable } from './sheet';

export type DecimalSeparator = ',' | '.';

/** Para cada coluna do arquivo, a coluna da tabela onde ela entra (ou null para ficar de fora). */
export type ImportTargets = Array<string | null>;

const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export const importableColumns = <T extends TableColumnInfo>(columns: T[]): T[] => columns.filter((c) => columnFamily(c.type) !== 'binary');

/** Liga pelo nome e, no que sobrou, pelo comentário da coluna. Sem cabeçalho no arquivo, vale a ordem. */
export function autoTargets(headers: string[], columns: RecordColumn[], firstRowIsHeader: boolean): ImportTargets {
  const usable = importableColumns(columns);
  if (!firstRowIsHeader) return headers.map((_, i) => usable[i]?.name ?? null);
  const targets: ImportTargets = headers.map(() => null);
  const used = new Set<string>();
  for (const textOf of [(c: RecordColumn) => c.name, (c: RecordColumn) => c.comment ?? '']) {
    headers.forEach((header, i) => {
      const wanted = normalize(header);
      const match = targets[i] || !wanted ? undefined : usable.find((c) => !used.has(c.name) && normalize(textOf(c)) === wanted);
      if (!match) return;
      targets[i] = match.name;
      used.add(match.name);
    });
  }
  return targets;
}

/** Troca o destino de uma coluna do arquivo. O destino que já era de outra passa para esta. */
export const withTarget = (targets: ImportTargets, index: number, column: string | null): ImportTargets =>
  targets.map((t, i) => (i === index ? column : column !== null && t === column ? null : t));

const THOUSANDS = { ',': /^-?\d{1,3}(\.\d{3})+(,\d+)?$/, '.': /^-?\d{1,3}(,\d{3})+(\.\d+)?$/ };
const PLAIN = { ',': /^-?\d+(,\d+)?$/, '.': /^-?\d+(\.\d+)?$/ };

/** O separador que explica mais números do arquivo. `1.234` serve aos dois, então não conta. */
export function detectDecimal(rows: SheetRow[], delimiter: string | null): DecimalSeparator {
  let comma = 0;
  let dot = 0;
  for (const { cells } of rows.slice(0, 500)) {
    for (const cell of cells) {
      if (typeof cell !== 'string') continue;
      const text = cell.trim();
      const isComma = PLAIN[','].test(text) || THOUSANDS[','].test(text);
      const isDot = PLAIN['.'].test(text) || THOUSANDS['.'].test(text);
      if (isComma && !isDot) comma++;
      else if (isDot && !isComma) dot++;
    }
  }
  if (comma !== dot) return comma > dot ? ',' : '.';
  return delimiter === ',' ? '.' : ',';
}

/** Número sem notação científica: a máscara do Oracle não aceita `1e-7`. */
export function plainNumber(n: number): string {
  const text = String(n);
  const m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(text);
  if (!m) return text;
  const digits = m[2] + (m[3] ?? '');
  const point = 1 + Number(m[4]);
  if (point <= 0) return `${m[1]}0.${'0'.repeat(-point)}${digits}`;
  return m[1] + (digits.length <= point ? digits.padEnd(point, '0') : `${digits.slice(0, point)}.${digits.slice(point)}`);
}

type Converted = { value: string | null } | { problem: string };

function convertNumber(cell: string | number, decimal: DecimalSeparator): Converted {
  if (typeof cell === 'number') return { value: plainNumber(cell) };
  const text = cell.replace(/[\s\u00a0]/g, '').replace(/^(-?)R\$/i, '$1');
  if (text === '') return { value: null };
  if (/^-?\d+([.,]\d+)?E[+-]?\d+$/i.test(text)) return { problem: 'Notação científica: o Excel cortou os dígitos ao salvar. Formate a coluna como número e salve de novo' };
  const thousands = decimal === ',' ? /\./g : /,/g;
  if (THOUSANDS[decimal].test(text)) return { value: text.replace(thousands, '').replace(',', '.') };
  if (PLAIN[decimal].test(text)) return { value: text.replace(',', '.') };
  const other = decimal === ',' ? '.' : ',';
  return { problem: PLAIN[other].test(text) ? `Usa "${other}" como decimal, e o arquivo está como "${decimal}"` : 'Não é um número' };
}

function convertDate(cell: string | number): Converted {
  if (typeof cell === 'number') return { problem: 'É um número, não uma data. No Excel, formate a coluna como data' };
  if (cell.trim() === '') return { value: null };
  const parsed = parseDateText(cell);
  return parsed ? { value: `${parsed.day} ${parsed.time}${parsed.ms ? `.${parsed.ms}` : ''}` } : { problem: 'Não é uma data DD/MM/AAAA válida' };
}

const TRUE_TEXT = new Set(['1', 't', 'true', 'y', 'yes', 's', 'sim', 'verdadeiro']);
const FALSE_TEXT = new Set(['0', 'f', 'false', 'n', 'no', 'nao', 'falso']);

/** Célula do arquivo no formato que o serviço grava, ou o motivo de não servir. Célula vazia é NULL. */
export function convertCell(cell: Cell | undefined, column: TableColumnInfo, decimal: DecimalSeparator): Converted {
  if (isEmptyCell(cell) || cell === null || cell === undefined) return { value: null };
  switch (columnFamily(column.type)) {
    case 'number':
      return convertNumber(cell, decimal);
    case 'date':
    case 'timestamp':
    case 'timestamptz':
      return convertDate(cell);
    case 'boolean': {
      const text = normalize(String(cell));
      if (TRUE_TEXT.has(text)) return { value: 'true' };
      return FALSE_TEXT.has(text) ? { value: 'false' } : { problem: 'Não é sim ou não' };
    }
    default: {
      const text = typeof cell === 'number' ? plainNumber(cell) : cell;
      // `==` porque no formulário um "=" na frente é expressão; aqui tudo é texto
      const problem = fieldProblem({ text: text.startsWith('=') ? `=${text}` : text, isNull: false }, column);
      return problem ? { problem } : { value: text };
    }
  }
}

/** Casas decimais que a coluna guarda, ou null quando não há limite. */
function scaleOf(type: string): number | null {
  if (/^(integer|int\d*|bigint|smallint|tinyint|mediumint)\b/i.test(type)) return 0;
  const m = /^(?:number|numeric|decimal|dec)\s*\(\s*\d+\s*(?:,\s*(-?\d+)\s*)?\)/i.exec(type);
  return m ? Number(m[1] ?? 0) : null;
}

export interface ImportProblem {
  line: number;
  column: string;
  value: string;
  message: string;
}

export interface ImportRow {
  line: number;
  /** Na ordem das colunas sem valor fixo. */
  values: Array<string | null>;
}

export interface ImportPlan {
  columns: DbImportColumn[];
  rows: ImportRow[];
  problems: ImportProblem[];
  /** Total de problemas; a lista guarda só os primeiros. */
  problemCount: number;
  /** Colunas que recebem mais casas decimais do que guardam: o banco arredonda sem avisar. */
  rounded: string[];
}

export const MAX_LISTED_PROBLEMS = 100;

export interface PlanInput {
  table: SheetTable;
  targets: ImportTargets;
  /** Texto digitado para colunas que não estão no arquivo; `=SYSDATE` é expressão, como no formulário. */
  fixed: Record<string, string>;
  columns: RecordColumn[];
  decimal: DecimalSeparator;
  ctx: LiteralContext;
}

/** Converte todas as linhas e junta os problemas. Nada vai ao banco aqui. */
export function buildImportPlan({ table, targets, fixed, columns, decimal, ctx }: PlanInput): ImportPlan {
  const byName = new Map(columns.map((c) => [c.name, c]));
  const mapped = targets.flatMap((name, index) => {
    const column = name === null ? undefined : byName.get(name);
    return column ? [{ index, column, scale: columnFamily(column.type) === 'number' ? scaleOf(column.type) : null }] : [];
  });
  const mappedNames = new Set(mapped.map((m) => m.column.name));
  const constants = columns.filter((c) => !mappedNames.has(c.name) && (fixed[c.name] ?? '') !== '');

  const problems: ImportProblem[] = [];
  const rounded = new Set<string>();
  let problemCount = 0;
  const rows = table.rows.map(({ line, cells }): ImportRow => {
    const values = mapped.map(({ index, column, scale }) => {
      const converted = convertCell(cells[index], column, decimal);
      if ('problem' in converted) {
        problemCount++;
        if (problems.length < MAX_LISTED_PROBLEMS) problems.push({ line, column: column.name, value: String(cells[index]), message: converted.problem });
        return null;
      }
      const decimals = scale === null ? 0 : converted.value?.split('.')[1]?.replace(/0+$/, '').length ?? 0;
      if (scale !== null && decimals > Math.max(scale, 0)) rounded.add(column.name);
      return converted.value;
    });
    return { line, values };
  });

  return {
    columns: [
      ...mapped.map(({ column }): DbImportColumn => ({ name: column.name, type: column.type })),
      ...constants.map((c): DbImportColumn => ({ name: c.name, type: c.type, expression: fieldToSql({ text: fixed[c.name], isNull: false }, c, ctx) }))
    ],
    rows,
    problems,
    problemCount,
    rounded: [...rounded]
  };
}

/** Colunas que não vêm do arquivo: as obrigatórias primeiro, que são as que costumam fazer falta. */
export function columnsOutside(columns: RecordColumn[], targets: ImportTargets): RecordColumn[] {
  const mapped = new Set(targets);
  const outside = importableColumns(columns).filter((c) => !mapped.has(c.name));
  return [...outside.filter(isRequiredColumn), ...outside.filter((c) => !isRequiredColumn(c))];
}
