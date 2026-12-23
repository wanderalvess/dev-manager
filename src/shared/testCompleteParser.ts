import type { TestCompleteError, TestCompleteRun, TestCompleteScenario, TestCompleteStatus } from './testCompleteTypes';

const STATUS_BY_CODE: Record<number, TestCompleteStatus> = { 0: 'passed', 1: 'warning', 2: 'failed' };
const TEST_LOG_RE = /^(script|keyword) test log/i;
const CHECKPOINT_RE = /checkpoint\s+(\S+)/i;
const EXPECTED_LABEL = 'Valor esperado:';
const ACTUAL_LABEL = 'Valor gravado:';
const ENTITIES: Record<string, string> = { nbsp: ' ', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", amp: '&' };

type Json = Record<string, unknown>;

const asObject = (value: unknown): Json =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : {};
const asList = (value: unknown): Json[] => (Array.isArray(value) ? value.map(asObject) : []);
const asText = (value: unknown): string => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '');
const asNumber = (value: unknown): number | null => {
  const text = asText(value).trim();
  const parsed = Number(text);
  return text !== '' && Number.isFinite(parsed) ? parsed : null;
};

/**
 * Nome de uma parte do log, igual no Content-Location e nos links entre as partes: sem servidor, em minúsculas.
 * Os dois lados passam por aqui porque a exportação varia maiúsculas e escape (%20) entre um e outro.
 */
export function normalizeLogPartName(location: string): string {
  const path = location.trim().replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, '').replace(/^(\.?\/)+/, '').replace(/[?#].*$/, '');
  try {
    return decodeURIComponent(path).toLowerCase();
  } catch {
    return path.toLowerCase();
  }
}

/** Os arquivos .js do log são `_json_loaded("nome", {...})`: extrai só o JSON, sem executar nada. */
export function parseLogScript(source: string): unknown {
  const call = /^[^("]*\(\s*"(?:[^"\\]|\\.)*"\s*,/.exec(source);
  const start = call ? call[0].length : source.indexOf(',') + 1;
  const end = source.lastIndexOf(')');
  if (start <= 0 || end <= start) throw new Error('Conteúdo inesperado em uma parte do log.');
  return JSON.parse(source.slice(start, end));
}

export function stripLogHtml(text: string): string {
  return text
    .replace(/<[^<>]*>/g, ' ')
    .replace(/&(nbsp|lt|gt|quot|apos|#39|amp);/g, (_, name: string) => ENTITIES[name])
    .trim();
}

/** Separa divergência de valor (chegou à validação) dos outros erros. */
export function classifyLogError(item: unknown): TestCompleteError {
  const entry = asObject(item);
  const message = stripLogHtml(asText(entry.Message));
  const detail = stripLogHtml(asText(asObject(entry.AdditionalInfo).text));
  const expectedAt = detail.indexOf(EXPECTED_LABEL);
  const actualAt = expectedAt < 0 ? -1 : detail.indexOf(ACTUAL_LABEL, expectedAt + EXPECTED_LABEL.length);
  if (actualAt < 0) return { kind: 'other', message };
  const checkpoint = CHECKPOINT_RE.exec(message);
  return {
    kind: 'divergence',
    field: checkpoint ? checkpoint[1] : (detail.slice(0, expectedAt).trim().split(/\s+/)[0] ?? ''),
    expected: detail.slice(expectedAt + EXPECTED_LABEL.length, actualAt).trim(),
    actual: detail.slice(actualAt + ACTUAL_LABEL.length).trim(),
    message
  };
}

export interface LogPartSource {
  /** Conteúdo já lido de uma parte (`_json_loaded`), ou undefined quando ela não veio no arquivo. */
  read: (name: string) => unknown;
  fileName: string;
}

/**
 * Monta a execução a partir do `_root.js`. Cenário é o nó que tem log de teste próprio; os níveis acima dele são áreas.
 * O TestComplete informa um total maior porque também conta os grupos.
 */
export function buildTestCompleteRun(rootJson: unknown, source: LogPartSource): TestCompleteRun {
  const root = asObject(rootJson);
  const info = asObject(root.info);
  const suite = asText(root.name).trim();
  const scenarios: TestCompleteScenario[] = [];
  let scenariosWithoutDetail = 0;

  const addScenario = (node: Json, areas: string[], logs: Json[]) => {
    const errors: TestCompleteError[] = [];
    let missing = false;
    for (const provider of logs.flatMap((log) => asList(log.providers))) {
      const name = normalizeLogPartName(asText(provider.href));
      // Os provedores também apontam para imagens e páginas, que não trazem mensagens.
      if (!name.endsWith('.js')) continue;
      const content = source.read(name);
      if (content === undefined) missing = true;
      else errors.push(...asList(asObject(content).items).filter((i) => i.Type === 'Error').map(classifyLogError));
    }
    if (missing) scenariosWithoutDetail += 1;
    scenarios.push({
      name: asText(node.name).trim(),
      // Algumas exportações repetem o nome da suíte como primeiro nível.
      areas: areas[0] === suite ? areas.slice(1) : areas,
      status: STATUS_BY_CODE[asNumber(node.status) ?? -1] ?? 'other',
      errors
    });
  };

  const visit = (node: Json, areas: string[]) => {
    const children = asList(node.children);
    const logs = children.filter((child) => TEST_LOG_RE.test(asText(child.name)));
    if (logs.length > 0) return addScenario(node, areas, logs);
    const inside = [...areas, asText(node.name).trim()];
    children.forEach((child) => visit(child, inside));
  };
  asList(root.children).forEach((child) => visit(child, []));

  const startedAt = asNumber(info.startTime) || null;
  const endedAt = asNumber(info.endTime) || null;
  return {
    fileName: source.fileName,
    suite,
    machine: asText(info.computerName),
    user: asText(info.userName),
    testCompleteVersion: asText(info.version),
    startedAt,
    durationMinutes: startedAt && endedAt ? Math.round((endedAt - startedAt) / 6000) / 10 : null,
    errorMessages: asNumber(info.errorCount),
    scenarios,
    scenariosWithoutDetail
  };
}
