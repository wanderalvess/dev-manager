import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiScenarioRunResult } from '../../shared/apiScenarioTypes';
import type { AuthLockoutRunResult } from '../../shared/authLockoutTypes';
import type { EvidenceSession } from '../../shared/evidenceTypes';
import type { AppSettings } from '../../shared/types';
import { EvidenceService } from './EvidenceService';
import { ScenarioHistoryService } from './ScenarioHistoryService';
import { ScenarioEvidenceService } from './ScenarioEvidenceService';

const CONFIGURED_TOKEN = 'real-token';

function firstBlock(step: EvidenceSession['steps'][number]) {
  const block = step.blocks?.[0];
  if (!block) throw new Error('A execução deveria incluir um bloco de evidência.');
  return block;
}
describe('ScenarioEvidenceService', () => {
  let root: string;
  let history: ScenarioHistoryService;
  let evidence: EvidenceService;
  let service: ScenarioEvidenceService;
  let config: { getConfigFilePath: () => string };

  const apiRun = (patch: Partial<ApiScenarioRunResult> = {}): ApiScenarioRunResult => ({
    scenarioId: 'scenario-1',
    scenarioName: 'Validação de pedido',
    startedAt: '2026-12-08T10:00:00.000Z',
    finishedAt: '2026-12-08T10:00:00.120Z',
    success: false,
    request: {
      method: 'GET',
      url: 'https://api.example.test/pedidos',
      headers: { Authorization: 'Bearer ***', Accept: 'application/json' },
      body: '{"token":"***"}'
    },
    requestId: 'dm-test-123',
    response: {
      status: 500,
      durationMs: 120,
      headers: { 'content-type': 'application/json' },
      body: '{"authorization":"***"}',
      isJson: true
    },
    rules: [
      { ruleId: 'status', label: 'Status igual a 200', passed: true, expected: '200', actual: '200' },
      { ruleId: 'body', label: 'Corpo contém pedido', passed: false, expected: 'pedido', actual: 'erro' }
    ],
    exposure: [],
    log: [],
    markdown: '# Relatório da API',
    ...patch
  });

  const saveApiRun = async (result = apiRun()) => {
    const id = await history.saveApi(result);
    if (!id) throw new Error('Não foi possível gravar o histórico de teste.');
    return id;
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'scenario-evidence-'));
    config = { getConfigFilePath: () => path.join(root, 'config.json') };
    history = new ScenarioHistoryService(config);
    evidence = new EvidenceService({
      rootDir: path.join(root, 'evidencias'),
      getSettings: () => ({}) as AppSettings,
      fetchImpl: vi.fn() as unknown as typeof fetch,
      renderPdf: async () => Buffer.from('%PDF')
    });
    service = new ScenarioEvidenceService(config, history, evidence);
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('converte o histórico API em evidência persistida, mascarada e visível', async () => {
    const historyRunId = await saveApiRun();
    const result = await service.saveRunAsEvidence(historyRunId, {
      issueKey: 'MATCON-123',
      kind: 'qa',
      responsible: 'Analista',
      version: '1.2.3'
    });
    const stored = fs.readFileSync(path.join(result.evidencePath, 'session.json'), 'utf-8');
    const session = JSON.parse(stored);

    expect(result.historyRunId).toBe(historyRunId);
    expect(result.alreadySaved).toBe(false);
    expect(result.session).toMatchObject({
      task: 'MATCON-123',
      kind: 'qa',
      tester: 'Analista',
      environment: '1.2.3',
      title: 'Validação de pedido'
    });
    // Um passo por execução, com as regras listadas no esperado e no obtido.
    expect(session.steps).toHaveLength(1);
    expect(session.steps[0].result).toBe('failed');
    expect(session.steps[0].expected).toContain(': 200');
    expect(session.steps[0].expected).toContain(': pedido');
    expect(session.steps[0].actual).toMatch(/✔ .*: 200/);
    expect(session.steps[0].actual).toMatch(/✘ .*: erro/);
    expect(session.steps[0].blocks).toHaveLength(1);
    const block = firstBlock(session.steps[0]);
    expect(block).toMatchObject({ kind: 'api', phase: 'single' });
    expect(block.meta).toContain(historyRunId);
    expect(block.meta).toContain('dm-test-123');
    expect(block.meta).toContain('HTTP 500 · 120 ms · requestId dm-test-123');
    expect(block.meta).toContain(`historyRunId ${historyRunId}`);
    expect(stored).not.toContain('real-token');
    expect(stored).not.toContain(CONFIGURED_TOKEN);
    expect(path.extname(result.reportPath)).toBe('.html');
    expect(fs.existsSync(result.reportPath)).toBe(true);
    expect(evidence.list()).toMatchObject([{ id: result.session.id, task: 'MATCON-123', stepCount: 1 }]);
  });

  it('evidência única com várias execuções termina com o passo de resumo em tabela', async () => {
    const ok = (name: string, numped: number, lote: string) =>
      apiRun({
        scenarioName: name,
        success: true,
        requestId: `req-${numped}`,
        response: { status: 200, durationMs: 50, headers: {}, body: JSON.stringify({ success: true, data: { numped } }), isJson: true },
        rules: [
          { ruleId: 'status', label: 'Status igual a 200', passed: true, expected: '200', actual: '200' },
          { ruleId: 'db', label: 'NUMLOTE na PCPEDI', passed: true, expected: lote, actual: lote }
        ]
      });
    const ids = [await saveApiRun(ok('Cenário 1', 1003906, 'PR20LT1')), await saveApiRun(apiRun({ scenarioName: 'Cenário 2', requestId: 'req-2' }))];

    const result = await service.saveRunsAsCombinedEvidence(ids, {
      summaryColumns: [{ label: 'Pedido', path: 'data.numped' }, { label: 'NUMLOTE', path: 'rule:numlote' }]
    });

    const steps = result.session.steps;
    expect(steps).toHaveLength(3);
    const summary = steps[2];
    expect(summary.title).toBe('Resumo dos cenários');
    expect(summary.actual).toBe('1 de 2 cenários passaram.');
    expect(summary.result).toBe('failed');
    const table = firstBlock(summary).response ?? '';
    expect(firstBlock(summary).kind).toBe('text');
    expect(table).toContain('| Pedido ');
    expect(table).toMatch(/\| 1 +\| Cenário 1 +\| 200 +\| 2\/2 +\| 1003906 \| PR20LT1 +\| Passou/);
    expect(table).toMatch(/\| 2 +\| Cenário 2 +\| 500 +\| 1\/2 .*\| Falhou/);
    expect(fs.readFileSync(result.reportPath, 'utf-8')).toContain('Resumo dos cenários');
  });

  it('summary=false não acrescenta o resumo', async () => {
    const ids = [await saveApiRun(apiRun({ requestId: 'a' })), await saveApiRun(apiRun({ requestId: 'b' }))];
    const result = await service.saveRunsAsCombinedEvidence(ids, { summary: false });
    expect(result.session.steps).toHaveLength(2);
  });

  it('mascara tokens da URL antes de salvar a evidencia e gerar o relatorio', async () => {
    const sourceUrl = `https://api.example.test/pedidos?access_token=${CONFIGURED_TOKEN}&X-Amz-Security-Token=aws-session-token&page=2`;
    const request = { ...apiRun().request, url: sourceUrl };
    const historyRunId = await saveApiRun(apiRun({ request }));
    const sourceRecord = await history.get(historyRunId);
    expect(sourceRecord?.api?.request.url).toBe(sourceUrl);

    const result = await service.saveRunAsEvidence(historyRunId);
    const blockRequest = firstBlock(result.session.steps[0]).request ?? '';
    const storedEvidence = fs.readFileSync(path.join(result.evidencePath, 'session.json'), 'utf-8');
    const reportHtml = fs.readFileSync(result.reportPath, 'utf-8');

    expect(JSON.parse(blockRequest).url).toBe('https://api.example.test/pedidos?access_token=***&X-Amz-Security-Token=***&page=2');
    expect(blockRequest).not.toContain(CONFIGURED_TOKEN);
    expect(blockRequest).not.toContain('aws-session-token');
    expect(storedEvidence).not.toContain(CONFIGURED_TOKEN);
    expect(storedEvidence).not.toContain('aws-session-token');
    expect(reportHtml).not.toContain(CONFIGURED_TOKEN);
    expect(reportHtml).not.toContain('aws-session-token');
  });

  it('redacts credentials throughout persisted API proof while preserving ordinary values', async () => {
    const [requestApiKey, requestClientSecret, querySecret, urlUser, urlPassword, responseHeaderSecret, responseBodySecret, responseQuerySecret] = [
      'raw-request-api-key', 'raw-request-client-secret', 'raw-query-client-secret', 'raw-url-user',
      'raw-url-password', 'raw-response-api-token', 'raw-response-password', 'raw-response-url-token'
    ];
    const request = {
      ...apiRun().request,
      url: `https://${urlUser}:${urlPassword}@api.example.test/items?client_secret=${querySecret}&page=2`,
      headers: { 'X-API-Key': requestApiKey, 'X-Request-Id': 'ordinary-request-id' },
      body: JSON.stringify({ client_secret: requestClientSecret, productName: 'Ordinary Widget', page: 2 })
    };
    const response = {
      ...apiRun().response!,
      headers: { 'X-API-Token': responseHeaderSecret, 'X-Debug-Url': `https://${urlUser}:${urlPassword}@api.example.test/items?token=${responseQuerySecret}`, 'x-request-id': 'ordinary-response-id' },
      body: JSON.stringify({ password: responseBodySecret, productName: 'Ordinary Widget', page: 2, message: `Observed https://${urlUser}:${urlPassword}@api.example.test/items?access_token=${responseQuerySecret}` })
    };
    const historyRunId = await saveApiRun(apiRun({
      request, response,
      rules: [{ ruleId: 'echo', label: 'Secret echo', passed: false,
        expected: `client_secret=${requestClientSecret}`,
        actual: `Response echoed ${responseBodySecret}, ${requestApiKey}, and ${urlPassword}`
      }]
    }));
    const result = await service.saveRunAsEvidence(historyRunId);
    const storedEvidence = fs.readFileSync(path.join(result.evidencePath, 'session.json'), 'utf-8');
    const reportHtml = fs.readFileSync(result.reportPath, 'utf-8');
    const block = firstBlock(result.session.steps[0]);
    const requestProof = JSON.parse(block.request ?? '{}'), responseProof = JSON.parse(block.response ?? '{}');
    const proofRequestBody = JSON.parse(requestProof.body), proofResponseBody = JSON.parse(responseProof.body);

    for (const secret of [requestApiKey, requestClientSecret, querySecret, urlUser, urlPassword, responseHeaderSecret, responseBodySecret, responseQuerySecret]) {
      expect(storedEvidence).not.toContain(secret);
      expect(reportHtml).not.toContain(secret);
    }
    expect(requestProof.url).toContain('***:***@');
    expect(requestProof.url).toContain('page=2');
    expect(requestProof.headers).toMatchObject({ 'X-API-Key': '***', 'X-Request-Id': 'ordinary-request-id' });
    expect(proofRequestBody).toMatchObject({ client_secret: '***', productName: 'Ordinary Widget', page: 2 });
    expect(responseProof.headers).toMatchObject({ 'X-API-Token': '***', 'x-request-id': 'ordinary-response-id' });
    expect(responseProof.headers['X-Debug-Url']).toContain('***:***@');
    expect(proofResponseBody).toMatchObject({ password: '***', productName: 'Ordinary Widget', page: 2 });
    expect(result.session.steps[0].actual).not.toContain(responseBodySecret);
    expect(reportHtml).toContain('ordinary-request-id');
    expect(reportHtml).toContain('Ordinary Widget');
    expect(reportHtml).toContain('page=2');
  });

  it('resolve requestId e devolve a mesma sessão em chamadas repetidas', async () => {
    const historyRunId = await saveApiRun();
    const [byHistoryId, byRequestId] = await Promise.all([
      service.saveRunAsEvidence(historyRunId),
      service.saveRunAsEvidence('dm-test-123')
    ]);

    expect(byHistoryId.historyRunId).toBe(historyRunId);
    expect(byHistoryId.session.id).toBe(byRequestId.session.id);
    expect(byRequestId.alreadySaved).toBe(true);
    expect(evidence.list()).toHaveLength(1);
  });

  it('usa dev por padrão e coloca execuções sem issueKey em sem-tarefa', async () => {
    const historyRunId = await saveApiRun();
    const result = await service.saveRunAsEvidence(historyRunId);

    expect(result.session.kind).toBe('dev');
    expect(result.evidencePath).toContain(`${path.sep}sem-tarefa${path.sep}`);
  });

  it('cria um passo para execução sem regras e sem resposta', async () => {
    const historyRunId = await saveApiRun(apiRun({
      success: false,
      error: 'Conexão recusada',
      rules: [],
      response: undefined
    }));
    const result = await service.saveRunAsEvidence(historyRunId);

    expect(result.session.steps).toHaveLength(1);
    expect(result.session.steps[0]).toMatchObject({ title: 'Execução da API', result: 'failed', actual: 'Conexão recusada' });
    expect(result.session.steps[0].blocks).toHaveLength(1);
  });

  it('preserva status, corpo e erros sem regras e mascara query sensível no erro da resposta', async () => {
    const responseError = `Falha de transporte em https://api.example.test/pedidos?access_token=${CONFIGURED_TOKEN}&page=2`;
    const historyRunId = await saveApiRun(apiRun({
      success: false,
      error: 'A chamada falhou durante o transporte',
      rules: [],
      response: {
        ...apiRun().response!,
        status: 0,
        body: 'Corpo parcial da resposta',
        error: responseError
      }
    }));
    const result = await service.saveRunAsEvidence(historyRunId);
    const step = result.session.steps[0];
    const blockResponse = JSON.parse(firstBlock(step).response ?? '{}');
    const storedEvidence = fs.readFileSync(path.join(result.evidencePath, 'session.json'), 'utf-8');
    const reportHtml = fs.readFileSync(result.reportPath, 'utf-8');

    expect(step.actual).toBe([
      'HTTP 0',
      'Corpo parcial da resposta',
      'A chamada falhou durante o transporte',
      'Falha de transporte em https://api.example.test/pedidos?access_token=***&page=2'
    ].join('\n'));
    expect(blockResponse.error).toBe(
      'Falha de transporte em https://api.example.test/pedidos?access_token=***&page=2'
    );
    expect(storedEvidence).not.toContain(CONFIGURED_TOKEN);
    expect(reportHtml).not.toContain(CONFIGURED_TOKEN);
    expect(storedEvidence).toContain('&page=2');
    expect(reportHtml).toContain('&amp;page=2');
  });

  it('mascara tokens em URLs embutidas em erros de preflight sem regras', async () => {
    const error = `Falha de autenticação no preflight para https://api.example.test/oauth?access_token=${CONFIGURED_TOKEN}`;
    const historyRunId = await saveApiRun(apiRun({
      success: false,
      error,
      rules: [],
      response: undefined
    }));
    const result = await service.saveRunAsEvidence(historyRunId);
    const storedEvidence = fs.readFileSync(path.join(result.evidencePath, 'session.json'), 'utf-8');
    const reportHtml = fs.readFileSync(result.reportPath, 'utf-8');

    expect(result.session.steps[0].actual).toBe(
      'Falha de autenticação no preflight para https://api.example.test/oauth?access_token=***'
    );
    expect(storedEvidence).not.toContain(CONFIGURED_TOKEN);
    expect(reportHtml).not.toContain(CONFIGURED_TOKEN);
  });

  it('rejeita execução inexistente e IDs do histórico de bloqueio de login', async () => {
    await expect(service.saveRunAsEvidence('inexistente')).rejects.toThrow(/não encontrada/i);
    const lockoutId = await history.saveLockout({
      success: false,
      runId: 'lockout-1',
      startedAt: '2026-12-08T10:00:00.000Z',
      finishedAt: '2026-12-08T10:00:01.000Z',
      aborted: false,
      baseUrl: 'https://wta.example.test',
      logsUrl: 'https://wta.example.test/logs',
      checks: [],
      attempts: [],
      log: [],
      markdown: ''
    } as AuthLockoutRunResult);

    await expect(service.saveRunAsEvidence(lockoutId!)).rejects.toThrow(/Validação de API/i);
  });

  it('remove a sessão se a geração do relatório falhar', async () => {
    const historyRunId = await saveApiRun();
    vi.spyOn(evidence, 'generateReport').mockRejectedValueOnce(new Error('falha no relatório'));

    await expect(service.saveRunAsEvidence(historyRunId)).rejects.toThrow('falha no relatório');
    expect(evidence.list()).toEqual([]);
  });
});
