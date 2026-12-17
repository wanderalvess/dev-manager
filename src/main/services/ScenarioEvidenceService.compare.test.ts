import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiScenarioRunResult } from '../../shared/apiScenarioTypes';
import type { AppSettings } from '../../shared/types';
import { EvidenceService } from './EvidenceService';
import { ScenarioHistoryService } from './ScenarioHistoryService';
import { ScenarioEvidenceService } from './ScenarioEvidenceService';

const LOTE_PATH = 'data.preVendaItens[0].idRetaguardaProdutoLote';

describe('ScenarioEvidenceService: campos em foco e antes x depois', () => {
  let root: string;
  let history: ScenarioHistoryService;
  let evidence: EvidenceService;
  let service: ScenarioEvidenceService;

  const body = (lote: string) => JSON.stringify({
    success: true,
    data: { id: '845120377', cliente: { nome: 'MARIA' }, preVendaItens: [{ quantidade: 16, idRetaguardaProdutoLote: lote }] }
  }, null, 2);

  const apiRun = (name: string, requestId: string, lote: string): ApiScenarioRunResult => ({
    scenarioId: 'scenario-1',
    scenarioName: name,
    startedAt: '2026-12-17T10:00:00.000Z',
    finishedAt: '2026-12-17T10:00:00.280Z',
    success: true,
    request: { method: 'GET', url: 'http://localhost:8889/pedido/1003901', headers: { Accept: 'application/json' } },
    requestId,
    response: { status: 200, durationMs: 280, headers: { server: 'Jetty' }, body: body(lote), isJson: true },
    rules: [{ ruleId: 'status', label: 'Status igual a 200', passed: true, expected: '200', actual: '200' }],
    exposure: [],
    log: [],
    markdown: '# Relatório'
  });

  const save = async (result: ApiScenarioRunResult) => {
    const id = await history.saveApi(result);
    if (!id) throw new Error('Não foi possível gravar o histórico de teste.');
    return id;
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'scenario-evidence-compare-'));
    const config = { getConfigFilePath: () => path.join(root, 'config.json') };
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

  it('grava o corpo da resposta como JSON de verdade, sem \\n escapado', async () => {
    const id = await save(apiRun('Antes', 'req-a', '20-PR20LT1'));
    const result = await service.saveRunAsEvidence(id, { saveJson: true });
    const response = result.session.steps[0].blocks![0].response ?? '';

    expect(response).not.toContain('\\n');
    expect(JSON.parse(response).body.data.preVendaItens[0].idRetaguardaProdutoLote).toBe('20-PR20LT1');
    const saida = fs.readFileSync(result.jsonFiles!.find((file) => file.endsWith('-saida.json'))!, 'utf-8');
    expect(saida).not.toContain('\\n');
    expect(JSON.parse(saida).body.success).toBe(true);
  });

  it('com fields, a prova mostra só o status e os campos; a resposta inteira fica nos .json', async () => {
    const id = await save(apiRun('Cenário', 'req-a', '20-PR20LT1'));
    const result = await service.saveRunAsEvidence(id, { fields: [`$.${LOTE_PATH}`], saveJson: true });
    const block = result.session.steps[0].blocks![0];

    expect(JSON.parse(block.response!)).toEqual({ status: 200, campos: { [LOTE_PATH]: '20-PR20LT1' } });
    expect(block.response).not.toContain('MARIA');
    expect(fs.readFileSync(result.jsonFiles!.find((file) => file.endsWith('-saida.json'))!, 'utf-8')).toContain('MARIA');
  });

  it('pedir a mesma execução com outros campos gera outra evidência', async () => {
    const id = await save(apiRun('Cenário', 'req-a', 'L1'));
    const completa = await service.saveRunAsEvidence(id);
    const enxuta = await service.saveRunAsEvidence(id, { fields: [LOTE_PATH] });
    const repetida = await service.saveRunAsEvidence(id, { fields: [LOTE_PATH] });

    expect(enxuta.alreadySaved).toBe(false);
    expect(enxuta.session.id).not.toBe(completa.session.id);
    expect(repetida.alreadySaved).toBe(true);
    expect(repetida.session.id).toBe(enxuta.session.id);
  });

  it('compare monta um passo só com antes e depois lado a lado, só com o campo que mudou', async () => {
    const ids = [await save(apiRun('ANTES sem filial', 'req-a', '20-PR20LT1')), await save(apiRun('DEPOIS com filial', 'req-b', '20-PR20LT1-1'))];
    const result = await service.saveRunsAsCombinedEvidence(ids, { compare: true, title: 'DDWMISSI-6164' });
    const [step, ...rest] = result.session.steps;

    expect(rest).toHaveLength(0);
    expect(step.title).toBe('Antes x depois — idRetaguardaProdutoLote');
    expect(step.actual).toBe(`${LOTE_PATH}: 20-PR20LT1 → 20-PR20LT1-1`);
    expect(step.blocks!.map((block) => [block.phase, block.title])).toEqual([['before', 'ANTES sem filial'], ['after', 'DEPOIS com filial']]);
    expect(JSON.parse(step.blocks![0].response!)).toEqual({ status: 200, campos: { [LOTE_PATH]: '20-PR20LT1' } });
    expect(JSON.parse(step.blocks![1].response!)).toEqual({ status: 200, campos: { [LOTE_PATH]: '20-PR20LT1-1' } });
    const html = fs.readFileSync(result.reportPath, 'utf-8');
    expect(html).toContain('Antes');
    expect(html).toContain('Depois');
    expect(html).not.toContain('MARIA');
    expect(html).not.toContain('Resumo dos cenários');
  });

  it('compare com fields usa os campos pedidos, mesmo que não tenham mudado', async () => {
    const ids = [await save(apiRun('A', 'req-a', 'L1')), await save(apiRun('B', 'req-b', 'L2'))];
    const result = await service.saveRunsAsCombinedEvidence(ids, { compare: true, fields: ['data.id'] });

    expect(result.session.steps[0].actual).toBe('data.id: 845120377 → 845120377');
  });

  it('compare sem diferença avisa que nenhum campo mudou e mostra as respostas inteiras', async () => {
    const ids = [await save(apiRun('A', 'req-a', 'L1')), await save(apiRun('B', 'req-b', 'L1'))];
    const result = await service.saveRunsAsCombinedEvidence(ids, { compare: true });

    expect(result.session.steps[0].actual).toBe('Nenhum campo do JSON mudou entre as duas execuções.');
    expect(result.session.steps[0].blocks![0].response).toContain('MARIA');
  });

  it('compare exige exatamente 2 execuções', async () => {
    const one = [await save(apiRun('A', 'req-a', 'L1'))];
    await expect(service.saveRunsAsCombinedEvidence(one, { compare: true })).rejects.toThrow(/exatamente 2/);
    expect(evidence.list()).toHaveLength(0);
  });
});
