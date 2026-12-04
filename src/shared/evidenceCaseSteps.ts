/** Passo de um caso de teste no formato do Zephyr: o que fazer, com que dados e o que se espera. */
export interface EvidenceCaseStep {
  title: string;
  testData?: string;
  expected?: string;
}

export const CASE_STEPS_MAX = 100;
const TITLE_MAX = 200;
const FIELD_MAX = 2000;

/** Tira a numeração que o caso de teste costuma trazer ("1.", "2)", "Passo 3:", "Step 4 -", marcadores). */
const stripNumbering = (value: string): string => value.replace(/^\s*(?:(?:passo|step|etapa)\s*)?\d+\s*[.):\-–]\s*/i, '').replace(/^\s*[-*•]\s+/, '').trim();

const clip = (value: string, max: number): string | undefined => {
  const clean = value.trim();
  return clean ? clean.slice(0, max) : undefined;
};

const HEADER = /^(?:passo|step|descri[cç][aã]o|description)\b/i;
const EXPECTED_HEADER = /(?:resultado|result|esperado|expected)/i;

/**
 * Lê passos colados de um caso de teste (Zephyr ou texto livre): um por linha.
 * Colunas separadas por TAB (colar de uma tabela) ou por " | " viram passo, dados de teste e resultado esperado.
 * Com uma coluna só, a linha é o passo. Linhas em branco, a numeração e a linha de cabeçalho são ignoradas.
 */
export function parseCaseSteps(input: string): EvidenceCaseStep[] {
  const steps: EvidenceCaseStep[] = [];
  const lines = input.split(/\r?\n/);
  let first = true;
  for (const raw of lines) {
    if (!raw.trim()) continue;
    const cols = (raw.includes('\t') ? raw.split('\t') : raw.includes(' | ') ? raw.split(' | ') : [raw]).map((c) => c.trim());
    const isHeader = first && cols.length > 1 && HEADER.test(cols[0]) && EXPECTED_HEADER.test(cols[cols.length - 1]);
    first = false;
    if (isHeader) continue;
    const title = clip(stripNumbering(cols[0] ?? ''), TITLE_MAX);
    if (!title) continue;
    const step: EvidenceCaseStep = { title };
    if (cols.length >= 3) {
      const testData = clip(cols[1], FIELD_MAX);
      if (testData) step.testData = testData;
      const expected = clip(cols.slice(2).join(' '), FIELD_MAX);
      if (expected) step.expected = expected;
    } else if (cols.length === 2) {
      const expected = clip(cols[1], FIELD_MAX);
      if (expected) step.expected = expected;
    }
    steps.push(step);
    if (steps.length >= CASE_STEPS_MAX) break;
  }
  return steps;
}
