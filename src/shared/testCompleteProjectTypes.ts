// Projeto do TestComplete lido de uma pasta. Ver docs/specs/273-passo-a-passo-testcomplete.md.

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

/** Arquivo do projeto que ficou de fora, com o motivo. */
export interface TestCompleteProjectProblem {
  file: string;
  reason: string;
}
