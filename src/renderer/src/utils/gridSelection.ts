export interface CellPos {
  row: number;
  /** -1 é a coluna do número da linha. */
  col: number;
}

/** Seleção na grade: do ponto onde começou até onde a pessoa arrastou. `rows` e `columns` pegam a faixa inteira. */
export interface GridRange {
  anchor: CellPos;
  focus: CellPos;
  mode: 'cells' | 'rows' | 'columns';
}

export interface GridBounds {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export function boundsOf(range: GridRange, rowCount: number, columnCount: number): GridBounds {
  const { anchor, focus, mode } = range;
  const allRows = mode === 'columns';
  const allColumns = mode === 'rows';
  return {
    top: allRows ? 0 : Math.min(anchor.row, focus.row),
    bottom: allRows ? rowCount - 1 : Math.max(anchor.row, focus.row),
    left: allColumns ? 0 : Math.max(0, Math.min(anchor.col, focus.col)),
    right: allColumns ? columnCount - 1 : Math.max(anchor.col, focus.col)
  };
}

export const isMultiple = (b: GridBounds): boolean => b.top !== b.bottom || b.left !== b.right;

export const containsCell = (b: GridBounds | null, row: number, col: number): boolean =>
  !!b && row >= b.top && row <= b.bottom && col >= b.left && col <= b.right;

const STEPS: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

/** Shift+seta: leva a ponta da seleção uma célula adiante, sem sair da grade. Outra tecla devolve null. */
export function extendRange(range: GridRange, key: string, rowCount: number, columnCount: number): GridRange | null {
  const step = STEPS[key];
  if (!step) return null;
  const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);
  return {
    ...range,
    focus: { row: clamp(range.focus.row + step[0], rowCount - 1), col: range.mode === 'rows' ? range.focus.col : clamp(range.focus.col + step[1], columnCount - 1) }
  };
}

// ---------------------------------------------------------------------------
// Resumo: contagem, soma, média, menor e maior
// ---------------------------------------------------------------------------

/** Acima disso só conta: percorrer milhões de células a cada movimento do mouse travaria a tela. */
export const MAX_SUMMARY_CELLS = 200_000;

/** Com mais colunas de número que isso, o rodapé viraria uma lista: melhor pedir para selecionar menos. */
export const MAX_SUM_COLUMNS = 4;

export interface ColumnNumbers {
  column: string;
  sum: string;
  average: string;
  min: string;
  max: string;
}

export interface SelectionSummary {
  rows: number;
  columns: number;
  /** Células com valor; undefined quando a seleção é grande demais para percorrer. */
  filled?: number;
  /** Uma entrada por coluna: somar código de cliente com valor de pedido daria um número sem sentido. */
  numbers: ColumnNumbers[];
  /** Colunas de número demais para somar no rodapé. */
  hasTooManyNumbers?: boolean;
}

const DECIMAL = /^-?\d+(\.\d+)?$/;
const groupThousands = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Inteiro com `scale` casas embutidas → `1.234,50`. Com centavos mostra ao menos duas casas. */
function formatScaled(value: bigint, scale: number): string {
  const negative = value < BigInt(0);
  const digits = (negative ? -value : value).toString().padStart(scale + 1, '0');
  const integer = groupThousands(digits.slice(0, digits.length - scale));
  let fraction = scale > 0 ? digits.slice(-scale) : '';
  if (fraction) fraction = fraction.replace(/0+$/, '').padEnd(2, '0');
  if (/^0*$/.test(fraction)) fraction = '';
  return `${negative ? '-' : ''}${integer}${fraction ? `,${fraction}` : ''}`;
}

function toScaled(text: string, scale: number): bigint {
  const negative = text.startsWith('-');
  const [integer, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const value = BigInt(integer + fraction.padEnd(scale, '0'));
  return negative ? -value : value;
}

const formatNumber = (n: number, digits: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: digits });

/** Soma em inteiros: em ponto flutuante, 0,1 + 0,2 daria 0,30000000000000004 e a conferência de valores não fecharia. */
function summarizeNumbers(column: string, texts: string[]): ColumnNumbers {
  const values = texts.map(Number);
  let min = values[0];
  let max = values[0];
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const isExact = texts.every((t) => DECIMAL.test(t));
  const scale = isExact ? texts.reduce((most, t) => Math.max(most, (t.split('.')[1] ?? '').length), 0) : 6;
  const digits = Math.max(2, Math.min(scale, 10));
  const total = isExact ? texts.reduce((acc, t) => acc + toScaled(t, scale), BigInt(0)) : null;
  const plain = values.reduce((acc, v) => acc + v, 0);
  return {
    column,
    sum: total === null ? formatNumber(plain, digits) : formatScaled(total, scale),
    average: formatNumber(plain / texts.length, digits),
    min: formatNumber(min, digits),
    max: formatNumber(max, digits)
  };
}

type Row = Record<string, unknown>;

/** `rows` e `columns` já são só os selecionados. Soma apenas colunas que a grade reconheceu como numéricas. */
export function summarizeSelection(rows: Row[], columns: string[], isNumeric: (column: string) => boolean): SelectionSummary {
  const summary: SelectionSummary = { rows: rows.length, columns: columns.length, numbers: [] };
  if (rows.length * columns.length > MAX_SUMMARY_CELLS) return summary;
  let filled = 0;
  const hasTooManyNumbers = columns.filter(isNumeric).length > MAX_SUM_COLUMNS;
  for (const column of columns) {
    const numeric = !hasTooManyNumbers && isNumeric(column);
    const numbers: string[] = [];
    for (const row of rows) {
      const value = row[column];
      if (value === null || value === undefined || value === '') continue;
      filled++;
      if (!numeric) continue;
      const text = String(value).trim();
      if (text !== '' && Number.isFinite(Number(text))) numbers.push(text);
    }
    if (numbers.length > 0) summary.numbers.push(summarizeNumbers(column, numbers));
  }
  return { ...summary, filled, hasTooManyNumbers };
}
