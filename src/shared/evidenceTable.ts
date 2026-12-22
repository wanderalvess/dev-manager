// Resultado de SQL como tabela: lê o texto gravado na prova e o compara com o esperado colado do Excel.

export interface EvidenceTable {
  columns: string[];
  rows: string[][];
  /** Linha final "… resultado limitado a N linhas": o banco devolveu mais do que foi gravado. */
  note?: string;
}

export type EvidenceCellStatus = 'ok' | 'diff';
export interface EvidenceCellCheck {
  status: EvidenceCellStatus;
  expected: string;
}

export interface EvidenceTableComparison {
  passed: boolean;
  checked: number;
  matched: number;
  /** Colunas do esperado que a consulta não devolveu. */
  missingColumns: string[];
  expectedRows: number;
  actualRows: number;
  /** cells[linha][coluna da consulta]; ausente quando a coluna não está no esperado. */
  cells: (EvidenceCellCheck | undefined)[][];
  /** Uma frase por divergência, para a lista de regras. */
  problems: string[];
}

const SEPARATOR_RE = /^-+(\+-+)*$/;
const LIMIT_NOTE_RE = /^… resultado limitado/;
const DELIMITERS = ['\t', ';', '|'] as const;

const linesOf = (text: string | undefined): string[] =>
  (text ?? '').replace(/\r\n?/g, '\n').split('\n').filter((l) => l.trim() !== '');

/** Formato de formatQueryTable: as posições vêm da linha de traços, então um "|" dentro do valor não quebra a coluna. */
function parseAligned(lines: readonly string[]): string[][] {
  const plus = [...lines[1].trimEnd()].flatMap((c, i) => (c === '+' ? [i] : []));
  const cut = (line: string) => [-2, ...plus].map((p, i) => line.slice(p + 2, plus[i] === undefined ? undefined : plus[i] - 1).trim());
  return [lines[0], ...lines.slice(2)].map(cut);
}

/**
 * Texto de tabela em colunas e linhas: o resultado gravado pelo Hub ou algo colado (Excel, navegador, CSV com ";").
 * Devolve null quando não parece tabela. `singleColumn` aceita texto sem separador como tabela de uma coluna.
 */
export function parseEvidenceTable(text: string | undefined, singleColumn = false): EvidenceTable | null {
  const all = linesOf(text);
  const note = all.find((l) => LIMIT_NOTE_RE.test(l));
  const lines = all.filter((l) => !LIMIT_NOTE_RE.test(l));
  if (lines.length === 0) return null;

  let grid: string[][];
  if (lines.length > 1 && SEPARATOR_RE.test(lines[1].trim())) grid = parseAligned(lines);
  else {
    const delimiter = DELIMITERS.find((d) => lines[0].includes(d));
    if (!delimiter && !singleColumn) return null;
    grid = lines.map((l) => (delimiter ? l.split(delimiter) : [l]).map((c) => c.trim()));
  }
  const [columns, ...rows] = grid;
  if (columns.some((c) => !c) || rows.some((r) => r.length > columns.length)) return null;
  return { columns, rows: rows.map((r) => columns.map((_, i) => r[i] ?? '')), ...(note ? { note } : {}) };
}

/**
 * 597,94 = 597.94 = 597.940, e NULL = vazio. Compara como texto, sem virar número: chave de NF-e tem mais dígitos do
 * que o JavaScript guarda, e código com zero à esquerda ("000") não é o mesmo que "0".
 */
export function normalizeCell(value: string): string {
  const v = value.trim();
  if (v === '' || v.toUpperCase() === 'NULL') return '';
  const plain = /^-?\d{1,3}(\.\d{3})+,\d+$/.test(v) ? v.replace(/\./g, '') : v;
  const m = /^(-?)(0|[1-9]\d*)?(?:[.,](\d+))?$/.exec(plain);
  if (!m || (m[2] === undefined && m[3] === undefined)) return v;
  const fraction = (m[3] ?? '').replace(/0+$/, '');
  return `${m[1]}${m[2] ?? '0'}${fraction ? `.${fraction}` : ''}`;
}

/** Compara linha a linha, na ordem, só as colunas presentes no esperado. */
export function compareEvidenceTables(expected: EvidenceTable, actual: EvidenceTable): EvidenceTableComparison {
  const key = (name: string) => name.trim().toUpperCase();
  const indexOf = new Map(actual.columns.map((c, i) => [key(c), i]));
  const missingColumns = expected.columns.filter((c) => !indexOf.has(key(c)));
  const problems: string[] = missingColumns.map((c) => `coluna ${c} não veio na consulta`);
  if (expected.rows.length !== actual.rows.length) problems.push(`${expected.rows.length} linha(s) esperada(s), ${actual.rows.length} obtida(s)`);

  let checked = 0;
  let matched = 0;
  const cells = Array.from({ length: Math.max(expected.rows.length, actual.rows.length) }, (_, r) => {
    const out: (EvidenceCellCheck | undefined)[] = actual.columns.map(() => undefined);
    const want = expected.rows[r];
    if (!want) return out;
    expected.columns.forEach((name, c) => {
      const at = indexOf.get(key(name));
      if (at === undefined) return;
      checked += 1;
      const got = actual.rows[r]?.[at];
      const ok = got !== undefined && normalizeCell(got) === normalizeCell(want[c]);
      if (ok) matched += 1;
      else if (got !== undefined) problems.push(`linha ${r + 1}, ${name}: esperado ${want[c] || 'vazio'}, obtido ${got || 'vazio'}`);
      out[at] = { status: ok ? 'ok' : 'diff', expected: want[c] };
    });
    return out;
  });
  return {
    passed: problems.length === 0 && checked > 0,
    checked,
    matched,
    missingColumns,
    expectedRows: expected.rows.length,
    actualRows: actual.rows.length,
    cells,
    problems
  };
}

export const EXPECTED_RULE_LABEL = 'resultado esperado';
const MAX_PROBLEMS = 5;

export type ExpectedCheck = { ok: boolean; detail: string; table?: EvidenceTable; comparison?: EvidenceTableComparison };

/** Compara o esperado com o resultado gravado. Sem esperado, ou sem resultado ainda, não há o que avaliar. */
export function checkExpectedResult(expectedText: string | undefined, response: string | undefined): ExpectedCheck | undefined {
  if (!expectedText?.trim() || !response?.trim()) return undefined;
  const expected = parseEvidenceTable(expectedText, true);
  if (!expected || expected.rows.length === 0) return { ok: false, detail: 'O esperado precisa do cabeçalho com os nomes das colunas e de ao menos uma linha.' };
  if (response.trim() === '(nenhuma linha)') return { ok: false, detail: `${expected.rows.length} linha(s) esperada(s), nenhuma obtida` };
  const table = parseEvidenceTable(response, true);
  if (!table) return { ok: false, detail: 'Não consegui ler o resultado como tabela.' };
  const comparison = compareEvidenceTables(expected, table);
  const { problems } = comparison;
  const more = problems.length > MAX_PROBLEMS ? `; e mais ${problems.length - MAX_PROBLEMS}` : '';
  const detail = comparison.passed ? `${comparison.matched} valor(es) conferem` : `${problems.slice(0, MAX_PROBLEMS).join('; ')}${more}`;
  return { ok: comparison.passed, detail, table, comparison };
}
