/** Publicação de casos e ciclos no Zephyr pelo servidor MCP: contratos e regras puras (sem rede nem Electron). */

export const ZEPHYR_CASE_TOOLS = ['zephyr_sync_project_config', 'create_test_cases', 'create_test_cycle'] as const;
export const ZEPHYR_MAX_CASES = 50;

export type ZephyrFieldValue = string | string[];

export interface ZephyrServerOption {
  id: string;
  name: string;
  /** Tem as tools de publicar casos e ciclos. */
  supported: boolean;
  error?: string;
}

export interface ZephyrFieldDef {
  name: string;
  type: string;
  required: boolean;
  options: string[];
}

export interface ZephyrProjectInfo {
  projectKey: string;
  caseFields: ZephyrFieldDef[];
  cycleFields: ZephyrFieldDef[];
  caseDefaults: Record<string, ZephyrFieldValue>;
  cycleDefaults: Record<string, ZephyrFieldValue>;
  priorities: string[];
  folders: string[];
  /** Consultas de apoio que falharam (prioridades, pastas): não impedem publicar. */
  warnings: string[];
}

export interface ZephyrStepDraft {
  description: string;
  testData: string;
  expectedResult: string;
}

export interface ZephyrCaseDraft {
  id: string;
  name: string;
  objective: string;
  precondition: string;
  steps: ZephyrStepDraft[];
}

export interface ZephyrTarget {
  serverId: string;
  projectKey: string;
  /** Pasta com o `.zephyr/<PROJETO>.json` do time. Vazio = pasta do próprio Hub. */
  workspace?: string;
}

export interface ZephyrPublishInput extends ZephyrTarget {
  issueKey: string;
  folder: string;
  priority: string;
  customFields: Record<string, ZephyrFieldValue>;
  cases: ZephyrCaseDraft[];
}

export interface ZephyrPublishResult {
  /** Falso quando nenhum caso foi criado: a contagem de uso lê este campo. */
  success: boolean;
  created: { id: string; key: string; name: string }[];
  failed: { id: string; name: string; error: string }[];
  warnings: string[];
}

export interface ZephyrCycleInput extends ZephyrTarget {
  issueKey: string;
  name: string;
  folder: string;
  caseKeys: string[];
  customFields: Record<string, ZephyrFieldValue>;
}

export type ZephyrSuggestedCase = Omit<ZephyrCaseDraft, 'id'>;

const PROJECT_KEY = /^[A-Z][A-Z_0-9]+$/;
const CASE_KEY = /^[A-Z][A-Z_0-9]+-T\d+$/;
const FOLDER = /^\/[^\\]*$/;
type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const isEmpty = (v: ZephyrFieldValue | undefined): boolean => v === undefined || (Array.isArray(v) ? v.length === 0 : !v.trim());

export const projectKeyOf = (issueKey: string): string => issueKey.replace(/-\d+$/, '').toUpperCase();
export const isZephyrProjectKey = (key: string): boolean => PROJECT_KEY.test(key);
export const emptyStep = (): ZephyrStepDraft => ({ description: '', testData: '', expectedResult: '' });

/** Chaves digitadas à mão, separadas por espaço, vírgula ou linha. */
export function parseCaseKeys(input: string): { keys: string[]; invalid: string[] } {
  const all = [...new Set(input.split(/[\s,;]+/).filter(Boolean).map((k) => k.toUpperCase()))];
  return { keys: all.filter((k) => CASE_KEY.test(k)), invalid: all.filter((k) => !CASE_KEY.test(k)) };
}

/** Só os campos preenchidos: vazio não vai, para o servidor aplicar o padrão do projeto. */
const filled = (fields: Record<string, ZephyrFieldValue>): Record<string, ZephyrFieldValue> =>
  Object.fromEntries(Object.entries(fields).filter(([, v]) => !isEmpty(v)));

function commonProblems(input: ZephyrTarget & { folder: string; customFields: Record<string, ZephyrFieldValue> }, defs: readonly ZephyrFieldDef[]): string[] {
  const out: string[] = [];
  if (!isZephyrProjectKey(input.projectKey)) out.push('Chave do projeto inválida (ex.: PROJ).');
  if (input.folder.trim() && !FOLDER.test(input.folder.trim())) out.push('A pasta começa com / e usa barras normais (ex.: /Vendas/Rotina 316).');
  for (const d of defs) if (d.required && isEmpty(input.customFields[d.name])) out.push(`Preencha o campo ${d.name}.`);
  return out;
}

/** O que falta para publicar. Vazio = pode enviar. */
export function publishProblems(input: ZephyrPublishInput, defs: readonly ZephyrFieldDef[]): string[] {
  const out = commonProblems(input, defs);
  if (input.cases.length === 0) out.push('Adicione pelo menos um caso.');
  if (input.cases.length > ZEPHYR_MAX_CASES) out.push(`O Zephyr recebe no máximo ${ZEPHYR_MAX_CASES} casos por vez.`);
  const seen = new Set<string>();
  input.cases.forEach((c, i) => {
    const label = `Caso ${i + 1}`;
    const name = c.name.trim();
    if (!name) out.push(`${label}: informe o nome.`);
    else if (name.length > 255) out.push(`${label}: o nome passa de 255 caracteres.`);
    else if (seen.has(name.toLowerCase())) out.push(`${label}: nome repetido.`);
    seen.add(name.toLowerCase());
    if (c.steps.length === 0) out.push(`${label}: adicione pelo menos um passo.`);
    c.steps.forEach((s, n) => {
      if (!s.description.trim() || !s.expectedResult.trim()) out.push(`${label}, passo ${n + 1}: preencha a ação e o resultado esperado.`);
    });
  });
  return out;
}

export function cycleProblems(input: ZephyrCycleInput, defs: readonly ZephyrFieldDef[]): string[] {
  const out = commonProblems(input, defs);
  if (!input.name.trim()) out.push('Informe o nome do ciclo.');
  else if (input.name.trim().length > 255) out.push('O nome do ciclo passa de 255 caracteres.');
  if (input.caseKeys.length === 0) out.push('Informe pelo menos um caso para o ciclo.');
  const bad = input.caseKeys.filter((k) => !CASE_KEY.test(k));
  if (bad.length) out.push(`Chave de caso inválida: ${bad.join(', ')} (ex.: PROJ-T10).`);
  return out;
}

const optional = (key: string, value: string): Raw => (value.trim() ? { [key]: value.trim() } : {});

export function buildCreateCasesArgs(input: ZephyrPublishInput, workspacePath: string): Raw {
  return {
    projectKey: input.projectKey,
    workspacePath,
    cases: input.cases.map((c) => ({
      name: c.name.trim(),
      ...optional('objective', c.objective),
      ...optional('precondition', c.precondition),
      ...optional('folder', input.folder),
      ...optional('priority', input.priority),
      ...(input.issueKey ? { issueLinks: [input.issueKey] } : {}),
      customFields: filled(input.customFields),
      steps: c.steps.map((s) => ({ description: s.description.trim(), ...optional('testData', s.testData), expectedResult: s.expectedResult.trim() }))
    }))
  };
}

export function buildCreateCycleArgs(input: ZephyrCycleInput, workspacePath: string): Raw {
  return {
    projectKey: input.projectKey,
    workspacePath,
    name: input.name.trim(),
    testCaseKeys: input.caseKeys,
    ...optional('folder', input.folder),
    ...(input.issueKey ? { issueKey: input.issueKey } : {}),
    customFields: filled(input.customFields)
  };
}

const parseFields = (raw: unknown): ZephyrFieldDef[] =>
  (Array.isArray(raw) ? raw : []).filter(isRaw).filter((f) => str(f.name)).map((f) => ({
    name: str(f.name),
    type: str(f.type),
    required: f.required === true,
    options: Array.isArray(f.options) ? f.options.filter((o): o is string => typeof o === 'string') : []
  }));

const parseDefaults = (raw: unknown): Record<string, ZephyrFieldValue> => {
  const out: Record<string, ZephyrFieldValue> = {};
  for (const [k, v] of Object.entries(isRaw(raw) ? raw : {})) {
    if (Array.isArray(v)) out[k] = v.map(String);
    else if (v !== null && v !== undefined && typeof v !== 'object') out[k] = String(v);
  }
  return out;
};

/** Resposta de `zephyr_sync_project_config`. */
export function parseProjectConfig(raw: unknown): Pick<ZephyrProjectInfo, 'caseFields' | 'cycleFields' | 'caseDefaults' | 'cycleDefaults'> {
  if (!isRaw(raw) || !isRaw(raw.fields)) throw new Error('O servidor MCP devolveu a configuração do projeto num formato que o Hub não reconhece.');
  const defaults = isRaw(raw.defaults) ? raw.defaults : {};
  return {
    caseFields: parseFields(raw.fields.TEST_CASE),
    cycleFields: parseFields(raw.fields.TEST_RUN),
    caseDefaults: parseDefaults(defaults.TEST_CASE),
    cycleDefaults: parseDefaults(defaults.TEST_RUN)
  };
}

/** Resposta de `create_test_cases`: liga cada item (índice começando em 1) ao caso da tela. */
export function parsePublishResult(raw: unknown, cases: readonly ZephyrCaseDraft[]): ZephyrPublishResult {
  if (!isRaw(raw) || !Array.isArray(raw.created)) {
    throw new Error('O servidor MCP respondeu num formato que o Hub não reconhece. Confira no Zephyr se os casos foram criados antes de enviar de novo.');
  }
  const caseOf = (item: Raw): ZephyrCaseDraft | undefined => cases[Number(item.index) - 1] ?? cases.find((c) => c.name.trim() === str(item.item));
  const warnings = Array.isArray(raw.warnings) ? raw.warnings.map(String) : [];
  const createdItems = raw.created.filter(isRaw);
  const created = createdItems.flatMap((i) => {
    const c = caseOf(i);
    if (!c) warnings.push(`O Zephyr criou ${str(i.key) || 'um caso'}, mas o Hub não identificou qual caso da tela é.`);
    return c ? [{ id: c.id, key: str(i.key), name: c.name }] : [];
  });
  const failed = (Array.isArray(raw.failed) ? raw.failed : []).filter(isRaw).flatMap((i) => {
    const c = caseOf(i);
    return c ? [{ id: c.id, name: c.name, error: str(i.error) || 'O Zephyr recusou o caso.' }] : [];
  });
  // Caso sem resposta pode ter sido criado: reenviar sem conferir duplicaria
  const answered = new Set([...created, ...failed].map((r) => r.id));
  for (const c of cases) {
    if (!answered.has(c.id)) failed.push({ id: c.id, name: c.name, error: 'O servidor não disse se este caso foi criado. Confira no Zephyr antes de enviar de novo.' });
  }
  return { success: createdItems.length > 0, created, failed, warnings };
}
