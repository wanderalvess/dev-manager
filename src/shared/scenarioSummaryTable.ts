import type { ApiScenarioRunResult } from './apiScenarioTypes';

/**
 * Coluna extra da tabela-resumo de uma evidência com vários cenários.
 * `path` lê um campo do JSON da resposta ("data.numeroPedido", "itens[0].numLote");
 * `rule:<trecho>` usa o valor obtido da primeira regra cujo rótulo contém o trecho (ex.: "rule:NUMLOTE").
 */
export interface ScenarioSummaryColumn {
  label: string;
  path: string;
}

const MAX_CELL = 60;

const clip = (value: string): string => {
  const flat = value.replace(/\s+/g, ' ').trim();
  return flat.length > MAX_CELL ? `${flat.slice(0, MAX_CELL - 1)}…` : flat;
};

/** Lê "a.b[0].c" de um objeto; devolve undefined se algum trecho não existir. */
export function readJsonPath(data: unknown, path: string): unknown {
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  let current: unknown = data;
  for (const part of parts) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function columnValue(run: ApiScenarioRunResult, column: ScenarioSummaryColumn): string {
  const path = column.path.trim();
  if (path.toLowerCase().startsWith('rule:')) {
    const needle = path.slice(5).trim().toLowerCase();
    const rule = run.rules.find((item) => item.label.toLowerCase().includes(needle));
    return rule ? rule.actual : '-';
  }
  if (!run.response?.body) return '-';
  try {
    const value = readJsonPath(JSON.parse(run.response.body), path);
    if (value === undefined || value === null || value === '') return '-';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  } catch {
    return '-';
  }
}

/** Tabela em texto alinhado (vai num bloco <pre> no HTML e em {code} no Jira): uma linha por cenário. */
export function buildScenarioSummaryTable(
  runs: readonly ApiScenarioRunResult[],
  columns: readonly ScenarioSummaryColumn[] = [],
  sanitize: (text: string) => string = (text) => text
): string {
  const header = ['#', 'Cenário', 'HTTP', 'Regras', ...columns.map((column) => column.label), 'Veredito'];
  const rows = runs.map((run, i) => {
    const passed = run.rules.filter((rule) => rule.passed).length;
    return [
      String(i + 1),
      run.scenarioName,
      run.response ? String(run.response.status) : 'sem resposta',
      run.rules.length ? `${passed}/${run.rules.length}` : '-',
      ...columns.map((column) => columnValue(run, column)),
      run.success ? 'Passou' : 'Falhou'
    ].map((cell) => clip(sanitize(cell)));
  });
  const widths = header.map((title, col) => Math.max(title.length, ...rows.map((row) => row[col].length)));
  const line = (cells: string[]) => `| ${cells.map((cell, col) => cell.padEnd(widths[col])).join(' | ')} |`;
  const separator = `|${widths.map((width) => '-'.repeat(width + 2)).join('|')}|`;
  return [line(header), separator, ...rows.map(line)].join('\n');
}
