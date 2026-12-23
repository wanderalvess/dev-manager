// Execução do TestComplete lida de um log exportado (.mht). Ver docs/specs/263-comparar-logs-testcomplete.md.

/** 'other' cobre um código de status que o log traga e o Hub não conheça: aparece à parte, nunca como aprovado. */
export type TestCompleteStatus = 'passed' | 'warning' | 'failed' | 'other';

/** O cenário chegou à validação e achou no banco um valor diferente do esperado. */
export interface TestCompleteDivergence {
  kind: 'divergence';
  /** Vazio quando o log não diz qual é o campo. */
  field: string;
  expected: string;
  actual: string;
  message: string;
}

/** Erro que não é de validação: tela, objeto ou script. */
export interface TestCompleteOtherError {
  kind: 'other';
  message: string;
}

export type TestCompleteError = TestCompleteDivergence | TestCompleteOtherError;

export interface TestCompleteScenario {
  name: string;
  /** Pastas da árvore do log até o cenário, sem o nome da suíte. */
  areas: string[];
  status: TestCompleteStatus;
  errors: TestCompleteError[];
}

export interface TestCompleteRun {
  fileName: string;
  suite: string;
  machine: string;
  user: string;
  testCompleteVersion: string;
  /** Milissegundos desde 1970, como o log grava; null quando ele não traz a data. */
  startedAt: number | null;
  durationMinutes: number | null;
  /** Total de mensagens de erro informado pelo próprio TestComplete. */
  errorMessages: number | null;
  scenarios: TestCompleteScenario[];
  /** Cenários cujo detalhe não veio no arquivo: a causa deles é desconhecida, e não "sem erro". */
  scenariosWithoutDetail: number;
}

/** Arquivo `.mht` de uma execução do resultado. */
export interface TestCompleteLogFile {
  filePath: string;
  sizeBytes: number;
  /** Por que o log completo não abre mais; null quando abre. */
  problem: string | null;
}

export interface TestCompleteResult {
  runs: TestCompleteRun[];
  /** Na mesma ordem de `runs`. */
  logs: TestCompleteLogFile[];
}

/** Linha de Comparações recentes. A aprovação e a data são da última execução. */
export interface TestCompleteRecent {
  id: string;
  savedAt: number;
  suite: string;
  runs: number;
  startedAt: number | null;
  passed: number;
  total: number;
}

/** O que a lista de logs mostra antes da análise. Sem `log`, `problem` diz o motivo e como resolver. */
export interface TestCompleteLogCheck {
  filePath: string;
  fileName: string;
  sizeBytes: number;
  log: { suite: string; startedAt: number | null; machine: string; scenarios: number } | null;
  problem: string | null;
}

export interface TestCompleteReadProgress {
  filePath: string;
  readBytes: number;
  totalBytes: number;
}
