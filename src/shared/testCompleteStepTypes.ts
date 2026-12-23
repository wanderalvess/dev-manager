// Passo a passo de um cenário do TestComplete, lido dos scripts. Ver docs/specs/273-passo-a-passo-testcomplete.md.
// Os textos podem trazer valores que a automação só calcula na hora: ver testCompleteUnknown.ts.

/** Aba de uma planilha do projeto, com os valores como texto. */
export interface TestCompleteTable {
  file: string;
  sheet: string;
  columns: string[];
  rows: string[][];
  /** Por que não deu para ler; null quando leu. */
  problem: string | null;
}

interface ActionBase {
  /** Condições que a automação só resolve na hora. Com alguma, a ação pode não acontecer. */
  conditions: string[];
  procedure: string;
}

export type TestCompleteStepAction = ActionBase &
  (
    | { type: 'keys'; target: string; value: string; dialog: string | null }
    | { type: 'click'; target: string; gesture: 'single' | 'double' | 'right'; dialog: string | null; button: string | null }
    | { type: 'select'; target: string; value: string }
    | { type: 'check'; target: string; property: string; value: string }
    | { type: 'message'; text: string }
  );

export interface TestCompleteStepQuery {
  /** Nome da conexão no script, como `servidor`. */
  connection: string;
  sql: string;
  /** Tudo que não for só leitura conta como alteração. */
  changesData: boolean;
  /** SELECT para anotar o valor atual antes de alterar; null quando não há como montar. */
  previewSql: string | null;
  conditions: string[];
  procedure: string;
}

/**
 * O que a pessoa precisa saber sobre a leitura do script:
 * - `unread`: trecho que o Hub não entendeu;
 * - `assumed`: um valor depende de condição, e valeu o primeiro caminho;
 * - `repeated`: repete na automação, mas aparece uma vez só;
 * - `limit`: o cenário passou de um limite de leitura, e o resto ficou de fora;
 * - `sheet`: planilha que não deu para ler.
 */
export interface TestCompleteStepNotice {
  kind: 'unread' | 'assumed' | 'repeated' | 'limit' | 'sheet';
  text: string;
  /** Script, a partir da pasta do projeto. */
  file: string;
  line: number;
}

export type TestCompleteStepKind = 'screen' | 'database' | 'check';

/** Parte da página em que o passo aparece. */
export type TestCompleteStepPart = 'before' | 'screen' | 'check' | 'restore';

export interface TestCompleteStep {
  number: number;
  kind: TestCompleteStepKind;
  /** null quando o cenário não confere nada no banco: não há como saber onde a preparação termina. */
  part: TestCompleteStepPart | null;
  unit: string;
  procedure: string;
  file: string;
  line: number;
  args: { name: string; value: string }[];
  actions: TestCompleteStepAction[];
  queries: TestCompleteStepQuery[];
  /** Valores esperados da conferência, com todas as linhas. */
  expected: TestCompleteTable[];
  notices: TestCompleteStepNotice[];
}

export interface TestCompleteScenarioSteps {
  /** Nome que a automação mostra ao rodar; vazio quando ela não mostra. */
  title: string;
  steps: TestCompleteStep[];
  /** Todas as abas usadas, inclusive as de entrada de dados. */
  tables: TestCompleteTable[];
  /** Avisos de trechos que ficam fora de qualquer passo. */
  notices: TestCompleteStepNotice[];
}
