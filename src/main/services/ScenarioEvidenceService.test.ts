import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiScenarioRunResult } from '../../shared/apiScenarioTypes';
import type { AuthLockoutRunResult } from '../../shared/authLockoutTypes';
import type { AppSettings } from '../../shared/types';
import { EvidenceService } from './EvidenceService';
import { ScenarioHistoryService } from './ScenarioHistoryService';
import { ScenarioEvidenceService } from './ScenarioEvidenceService';

const CONFIGURED_TOKEN = 'real-token';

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
    expect(session.steps).toHaveLength(2);
    expect(session.steps).toMatchObject([
      { expected: '200', actual: '200', result: 'passed' },
      { expected: 'pedido', actual: 'erro', result: 'failed' }
    ]);
    expect(session.steps[0].blocks).toHaveLength(1);
    expect(session.steps[0].blocks[0]).toMatchObject({ kind: 'api', phase: 'single' });
    expect(session.steps[0].blocks[0].meta).toContain(historyRunId);
    expect(session.steps[0].blocks[0].meta).toContain('dm-test-123');
    expect(session.steps[0].blocks[0].meta).toContain('"status":500');
    expect(session.steps[0].blocks[0].meta).toContain('"durationMs":120');
    expect(stored).not.toContain('real-token');
    expect(stored).not.toContain(CONFIGURED_TOKEN);
    expect(path.extname(result.reportPath)).toBe('.html');
    expect(fs.existsSync(result.reportPath)).toBe(true);
    expect(evidence.list()).toMatchObject([{ id: result.session.id, task: 'MATCON-123', stepCount: 2 }]);
  });

  it('mascara tokens da URL antes de salvar a evidencia e gerar o relatorio', async () => {
    const sourceUrl = `https://api.example.test/pedidos?access_token=${CONFIGURED_TOKEN}&X-Amz-Security-Token=aws-session-token&page=2`;
    const request = { ...apiRun().request, url: sourceUrl };
    const historyRunId = await saveApiRun(apiRun({ request }));
    const sourceRecord = await history.get(historyRunId);
    expect(sourceRecord?.api?.request.url).toBe(sourceUrl);

    const result = await service.saveRunAsEvidence(historyRunId);
    const blockRequest = result.session.steps[0].blocks[0].request ?? '';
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

  it('resolve requestId e devolve a mesma sessão em chamadas repetidas', async () => {
    const historyRunId = await saveApiRun();
    const [first, second] = await Promise.all([
      service.saveRunAsEvidence('dm-test-123'),
      service.saveRunAsEvidence('dm-test-123')
    ]);

    expect(first.historyRunId).toBe(historyRunId);
    expect(first.session.id).toBe(second.session.id);
    expect(second.alreadySaved).toBe(true);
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
    const blockResponse = JSON.parse(step.blocks[0].response ?? '{}');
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
