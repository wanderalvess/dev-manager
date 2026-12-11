/** Passo de um caso de teste no formato do Zephyr: o que fazer, com que dados e o que se espera. */
export interface EvidenceCaseStep {
  title: string;
  testData?: string;
  expected?: string;
  /** Índice do passo no script do caso do Zephyr (0, 1, …): é para ele que o resultado vai ao publicar. */
  zephyrIndex?: number;
}

/** Caso do Zephyr lido para virar evidência: nome, objetivo e pré-condição (texto puro) e os passos. */
export interface ZephyrCaseImport {
  key: string;
  name: string;
  objective?: string;
  precondition?: string;
  steps: EvidenceCaseStep[];
}

/** Ciclo do Zephyr (test run) lido para importar: os casos na ordem do ciclo, sem repetir. */
export interface ZephyrCycleImport {
  key: string;
  name: string;
  caseKeys: string[];
}

/** Resultado de importar um ciclo: uma evidência por caso; os casos que falharam não impedem os outros. */
export interface ZephyrCycleImportResult {
  cycleKey: string;
  created: { caseKey: string; sessionId: string; steps: number }[];
  failed: { caseKey: string; error: string }[];
}

/** Limite de casos por importação de ciclo: cada caso é uma chamada ao Zephyr e uma evidência. */
export const CYCLE_CASES_MAX = 100;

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

/** Um passo do caso como o Zephyr Scale Data Center devolve em `GET /testcase/{key}` (`testScript.steps`). */
export interface ZephyrDcTestStep {
  index?: number;
  description?: string;
  testData?: string;
  expectedResult?: string;
  /** Passo do tipo "chamar outro caso de teste". */
  testCaseKey?: string;
}

const NAMED_ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };

/** Converte o HTML dos campos do Zephyr (listas, quebras, negrito, imagens) em texto puro, uma linha por item. */
export function htmlToPlainText(html: string | undefined): string {
  if (!html) return '';
  const text = html
    .replace(/<img[^>]*>/gi, '')
    .replace(/<(ol|ul|p|div|tr)[^>]*>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|ol|ul|div|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#39|nbsp|amp|lt|gt|quot|apos);/gi, (m, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? m);
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line, i, all) => line !== '' || (i > 0 && all[i - 1] !== ''))
    .join('\n')
    .trim();
}

/** Linhas de um campo do Zephyr, sem marcador de lista e sem linhas vazias. */
const zephyrLines = (html: string | undefined): string[] =>
  htmlToPlainText(html)
    .split('\n')
    .map((l) => l.replace(/^-\s+/, '').trim())
    .filter(Boolean);

/** Junta itens de lista numa frase: "; " entre itens, sem repetir a pontuação que o item já tem. */
const joinSentences = (items: string[]): string =>
  items.reduce((acc, item) => (acc === '' ? item : `${acc}${/[.!?;:]$/.test(acc) ? ' ' : '; '}${item}`), '');

/** Sugestão de prova de API tirada de um passo do Zephyr: requisição e regras no formato do bloco de API. */
export interface CaseApiHint {
  method: string;
  /** Caminho com a query, como aparece no caso (ex.: /api/.../price?page=1). A base e a autenticação vêm do ambiente escolhido. */
  path: string;
  /** Regras no formato do bloco de API: "status 200", "contem <campo>". */
  checks: string[];
}

/**
 * Procura, num passo do Zephyr DC, a chamada de API descrita em texto: a rota (/api/...), o método e o que deve voltar.
 * Não inventa nada: sem rota, não há sugestão. Pré-condições de rotina (ex.: parâmetros na rotina 132) não entram aqui.
 */
export function apiHintFromZephyrStep(step: ZephyrDcTestStep): CaseApiHint | undefined {
  const description = htmlToPlainText(step.description);
  const data = htmlToPlainText(step.testData);
  const expected = htmlToPlainText(step.expectedResult);
  const route = /(\/(?:api|winthor)\/[^\s"'<>]+)/i.exec(`${data}\n${description}`)?.[1]?.replace(/[.,;)]+$/, '');
  if (!route) return undefined;
  const method = /\b(GET|POST|PUT|DELETE|PATCH)\b/i.exec(`${description}\n${data}`)?.[1]?.toUpperCase() ?? 'GET';
  const checks: string[] = [];
  const status = /status\s*code\s*(\d{3})/i.exec(expected)?.[1];
  if (status) checks.push(`status ${status}`);
  const attributes = new Set<string>();
  for (const m of expected.matchAll(/(?:atributo|campo)\s+([A-Za-z_][\w.]*)/gi)) attributes.add(m[1]);
  for (const attr of attributes) checks.push(`contem ${attr}`);
  return { method, path: route, checks };
}

/**
 * Converte os passos de um caso do Zephyr DC em passos do evidências, na ordem do campo `index`.
 * A API não garante a ordem da lista: passos sem `index` vão para o fim, na ordem recebida.
 * O título é a primeira linha da descrição; o restante da descrição vai para os dados de teste (como "Ação").
 * Nenhum passo é descartado: o resultado é publicado por índice, e pular um desalinharia os seguintes.
 * Sem descrição, o título vira "Executar o caso X" (passo que chama outro caso) ou "Passo N".
 */
export function zephyrDcStepsToCaseSteps(steps: ZephyrDcTestStep[]): EvidenceCaseStep[] {
  const ordered = steps
    .map((s, position) => ({ s, position }))
    .sort((a, b) => (a.s.index ?? Number.MAX_SAFE_INTEGER) - (b.s.index ?? Number.MAX_SAFE_INTEGER) || a.position - b.position)
    .map(({ s }) => s);
  const out: EvidenceCaseStep[] = [];
  ordered.forEach((s, position) => {
    if (out.length >= CASE_STEPS_MAX) return;
    const zephyrIndex = Number.isInteger(s.index) && (s.index as number) >= 0 ? (s.index as number) : position;
    const lines = zephyrLines(s.description);
    const fallback = s.testCaseKey ? `Executar o caso ${s.testCaseKey}` : `Passo ${zephyrIndex + 1}`;
    const title = clip(lines[0] ?? '', TITLE_MAX) ?? fallback;
    const step: EvidenceCaseStep = { title, zephyrIndex };
    const action = joinSentences(lines.slice(1));
    const testData = clip([action ? `Ação: ${action}` : '', ...zephyrLines(s.testData)].filter(Boolean).join('\n'), FIELD_MAX);
    if (testData) step.testData = testData;
    const expected = clip(joinSentences(zephyrLines(s.expectedResult)), FIELD_MAX);
    if (expected) step.expected = expected;
    out.push(step);
  });
  return out;
}
