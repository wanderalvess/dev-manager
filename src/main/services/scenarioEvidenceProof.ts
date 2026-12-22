import fs from 'fs';
import path from 'path';
import { buildScenarioSummaryTable, type ScenarioSummaryColumn } from '../../shared/scenarioSummaryTable';
import type { ScenarioRunRecord } from '../../shared/scenarioHistoryTypes';
import type { EvidenceService } from './EvidenceService';
import { prettyApiText } from './evidence/evidenceBlockHtml';
import { createApiEvidenceRedactor } from './scenarioEvidenceRedaction';
import { diffJsonFields, displayValue, fieldLabel, focusApiResponse, parseJsonBody, readFields } from './scenarioEvidenceFields';

type Session = ReturnType<EvidenceService['get']>;

/** A prova de API de uma execução já mascarada: requisição, resposta e linha de resumo prontas para virar bloco. */
export function buildApiProof(record: ScenarioRunRecord, fields: readonly string[] = []) {
  const api = record.api!;
  const redactor = createApiEvidenceRedactor(api);
  const safeRequest = redactor.sanitizeRequest(api.request);
  const safeResponse = redactor.sanitizeResponse(api.response);
  const focused = focusApiResponse(safeResponse, fields);
  return {
    api,
    redactor,
    safeResponse,
    focused: focused !== undefined,
    request: JSON.stringify(safeRequest, null, 2),
    // O corpo vem como texto JSON escapado: desaninha para o Hub e os anexos não mostrarem "\n" por toda parte.
    response: focused ?? (safeResponse ? prettyApiText(JSON.stringify(safeResponse, null, 2)) : undefined),
    meta: `HTTP ${api.response?.status ?? 0} · ${api.response?.durationMs ?? record.durationMs} ms · requestId ${api.requestId} · historyRunId ${record.id}`
  };
}

/** Grava `<n>-<cenário>-entrada.json` e `-saida.json` (dados já mascarados, `body` desaninhado) na pasta da evidência. */
export async function writeRunJsonFiles(dir: string, record: ScenarioRunRecord, n: number): Promise<string[]> {
  const api = record.api!;
  const redactor = createApiEvidenceRedactor(api);
  const slug = api.scenarioName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'api';
  const files = [
    [`${n}-${slug}-entrada.json`, redactor.sanitizeRequest(api.request)],
    [`${n}-${slug}-saida.json`, redactor.sanitizeResponse(api.response) ?? null]
  ] as const;
  try {
    for (const [name, data] of files) {
      await fs.promises.writeFile(path.join(dir, name), prettyApiText(JSON.stringify(data, null, 2)) ?? 'null', 'utf-8');
    }
  } catch (error) {
    throw new Error(`Não foi possível gravar os arquivos .json: ${error instanceof Error ? error.message : String(error)}`);
  }
  return files.map(([name]) => path.join(dir, name));
}

/**
 * Um passo só com "antes" e "depois" lado a lado: a primeira execução é o antes e a segunda o depois.
 * Sem `fields`, mostra só os campos do JSON que mudaram entre as duas respostas.
 */
export function addCompareStep(
  evidence: EvidenceService,
  sessionId: string,
  before: ScenarioRunRecord,
  after: ScenarioRunRecord,
  fields: readonly string[]
): Session {
  const probe = [buildApiProof(before), buildApiProof(after)];
  const bodies = probe.map((proof) => proof.safeResponse?.body);
  const parsed = bodies.map(parseJsonBody);
  const shown = fields.length ? [...fields] : parsed[0] !== undefined && parsed[1] !== undefined ? diffJsonFields(parsed[0], parsed[1]) : [];
  const [left, right] = [buildApiProof(before, shown), buildApiProof(after, shown)];
  const valuesBefore = readFields(left.safeResponse?.body, shown);
  const valuesAfter = readFields(right.safeResponse?.body, shown);

  const title = shown.length ? `Antes x depois — ${[...new Set(shown.map(fieldLabel))].join(', ')}` : 'Antes x depois';
  let session = evidence.addStep(sessionId, null, title.slice(0, 200));
  const step = session.steps[session.steps.length - 1];
  const lines = valuesBefore && valuesAfter
    ? shown.map((path) => `${path}: ${displayValue(valuesBefore[path])} → ${displayValue(valuesAfter[path])}`)
    : [];
  const comparable = parsed[0] !== undefined && parsed[1] !== undefined;
  const unchanged = comparable && JSON.stringify(parsed[0]) === JSON.stringify(parsed[1]);
  const actual = lines.length
    ? lines.join('\n')
    : unchanged
      ? 'Nenhum campo do JSON mudou entre as duas execuções.'
      : comparable ? 'A resposta mudou: compare o corpo completo abaixo.' : 'A resposta não é JSON: compare o corpo completo abaixo.';
  session = evidence.updateStep(sessionId, step.id, { actual, result: right.api.success ? 'passed' : 'failed' });

  for (const [phase, proof] of [['before', left], ['after', right]] as const) {
    session = evidence.addBlock(sessionId, step.id, {
      kind: 'api',
      phase,
      title: proof.redactor.sanitizeText(proof.api.scenarioName),
      request: proof.request,
      response: proof.response,
      meta: proof.meta
    });
  }
  return session;
}

/** Último passo da evidência única: a tabela com um cenário por linha, para quem revisa ver o resultado sem abrir cada passo. */
export function addSummaryStep(evidence: EvidenceService, sessionId: string, records: ScenarioRunRecord[], columns?: ScenarioSummaryColumn[]): Session {
  // Cada execução passa pelo seu próprio mascaramento antes de virar linha da tabela.
  const runs = records.map((record) => {
    const api = record.api!;
    const redactor = createApiEvidenceRedactor(api);
    return {
      ...api,
      scenarioName: redactor.sanitizeText(api.scenarioName),
      response: redactor.sanitizeResponse(api.response),
      rules: api.rules.map((rule) => ({ ...rule, label: redactor.sanitizeText(rule.label), actual: redactor.sanitizeText(rule.actual) }))
    };
  });
  const table = buildScenarioSummaryTable(runs, columns ?? []);
  const passed = runs.filter((run) => run.success).length;
  let session = evidence.addStep(sessionId, null, 'Resumo dos cenários', { expected: 'Todos os cenários conforme o esperado.' });
  const step = session.steps[session.steps.length - 1];
  session = evidence.updateStep(sessionId, step.id, {
    actual: `${passed} de ${runs.length} cenários passaram.`,
    result: passed === runs.length ? 'passed' : 'failed'
  });
  evidence.addBlock(sessionId, step.id, { kind: 'text', phase: 'single', title: 'Tabela de resultados', response: table });
  return evidence.get(sessionId);
}
