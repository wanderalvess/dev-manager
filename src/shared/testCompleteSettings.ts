// Parte do config.json do passo a passo: só caminhos de pasta, nomes e valores que a pessoa informou.

export interface TestCompleteProjectFolder {
  id: string;
  routine: string;
  folder: string;
}

export interface TestCompleteSettings {
  projects: TestCompleteProjectFolder[];
  /** Nome simples de um campo, pelo nome técnico em minúsculas. */
  fieldNames: Record<string, string>;
  /** Último valor informado para o que a automação calcula na hora, pelo nome em minúsculas. */
  values: Record<string, string>;
  /** Id da conexão do Hub ligada a cada banco do projeto, pela chave de `linkKey`. */
  links: Record<string, string>;
  /** Rotina confirmada para cada suíte de log, para o "Ver passo a passo" de uma falha. */
  suiteRoutines: Record<string, string>;
}

export const EMPTY_TESTCOMPLETE_SETTINGS: TestCompleteSettings = { projects: [], fieldNames: {}, values: {}, links: {}, suiteRoutines: {} };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const textMap = (value: unknown): Record<string, string> =>
  isRecord(value) ? Object.fromEntries(Object.entries(value).filter((e): e is [string, string] => typeof e[1] === 'string')) : {};

/** Lê o que está no config.json sem confiar no formato: o arquivo pode ter sido editado à mão. */
export function readTestCompleteSettings(value: unknown): TestCompleteSettings {
  if (!isRecord(value)) return EMPTY_TESTCOMPLETE_SETTINGS;
  const projects = (Array.isArray(value.projects) ? value.projects : []).filter(
    (p): p is TestCompleteProjectFolder =>
      isRecord(p) && typeof p.id === 'string' && typeof p.routine === 'string' && typeof p.folder === 'string' && p.folder !== ''
  );
  return { projects, fieldNames: textMap(value.fieldNames), values: textMap(value.values), links: textMap(value.links), suiteRoutines: textMap(value.suiteRoutines) };
}
