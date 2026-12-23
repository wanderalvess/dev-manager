// Projeto do TestComplete lido de uma pasta. Ver docs/specs/273-passo-a-passo-testcomplete.md.
import type { TestCompleteStepSummary } from './testCompleteStepSummary';
import type { TestCompleteScenarioSteps } from './testCompleteStepTypes';

/** Conexão citada pelos scripts. A senha nunca faz parte dela. */
export interface TestCompleteConnection {
  /** Nome usado no script. */
  name: string;
  /** DSN, TNS ou arquivo do banco; vazio quando o projeto não informa. */
  database: string;
  user: string;
}

/** Cenário do plano de testes. O mesmo procedimento em duas pastas do plano são dois cenários. */
export interface TestCompletePlanScenario {
  id: string;
  name: string;
  folders: string[];
  enabled: boolean;
  unit: string;
  procedure: string;
  /** Por que não dá para montar o passo a passo; null quando dá. */
  problem: string | null;
}

/** Pasta configurada, com o que o Hub achou nela. */
export interface TestCompleteProjectListing {
  /** Bancos citados pelo projeto, sem senha, para ligar às conexões do Hub. */
  connections: TestCompleteConnection[];
  id: string;
  routine: string;
  folder: string;
  /** Por que a pasta não pôde ser lida; null quando foi. */
  problem: string | null;
  scenarios: TestCompletePlanScenario[];
  /** Arquivos que ficaram de fora dentro de uma pasta lida. */
  problems: TestCompleteProjectProblem[];
}

/** Passo a passo de um cenário com o que a tela precisa do projeto. */
export interface TestCompleteScenarioDetail {
  projectId: string;
  scenario: TestCompletePlanScenario;
  routine: string;
  folder: string;
  connections: TestCompleteConnection[];
  result: TestCompleteScenarioSteps;
}

/** O que a biblioteca mostra de um cenário sem abri-lo. */
export interface TestCompleteLibraryEntry extends TestCompleteStepSummary {
  /** Planilha ou aba que não deu para ler, ou o motivo de o cenário inteiro ter falhado. */
  errors: string[];
}

export interface TestCompleteScenarioRef {
  projectId: string;
  scenarioId: string;
}

/** Um cenário do roteiro: o passo a passo, ou por que ele não pôde ser montado. */
export interface TestCompleteRouteItem {
  ref: TestCompleteScenarioRef;
  detail: TestCompleteScenarioDetail | null;
  error: string | null;
}

/** Arquivo do projeto que ficou de fora, com o motivo. */
export interface TestCompleteProjectProblem {
  file: string;
  reason: string;
}
