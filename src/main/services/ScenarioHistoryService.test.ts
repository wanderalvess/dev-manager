import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiScenarioRunResult } from '../../shared/apiScenarioTypes';
import { ScenarioHistoryService } from './ScenarioHistoryService';

vi.mock('crypto', async (importOriginal) => ({
  ...(await importOriginal<typeof import('crypto')>()),
  randomBytes: () => Buffer.from('5678ab', 'hex')
}));

describe('ScenarioHistoryService', () => {
  let root: string;
  let service: ScenarioHistoryService;

  const apiRun = (body: string): ApiScenarioRunResult => ({
    scenarioId: 'scenario-1',
    scenarioName: 'Cenário',
    startedAt: '2026-12-22T14:05:11.000Z',
    finishedAt: '2026-12-22T14:05:11.280Z',
    success: true,
    request: { method: 'GET', url: 'http://localhost:8889/pedido/1', headers: {} },
    requestId: 'req-a',
    response: { status: 200, durationMs: 280, headers: {}, body, isJson: false },
    rules: [],
    exposure: [],
    log: [],
    markdown: '# Relatório'
  });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'scenario-history-service-'));
    service = new ScenarioHistoryService({ getConfigFilePath: () => path.join(root, 'config.json') });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('grava a execução mesmo quando o id gerado tem cara de telefone', async () => {
    // Hora que termina em "1234" em base 36 + trecho aleatório "5678ab": o id fica r-…1234-5678ab.
    vi.spyOn(Date, 'now').mockReturnValue(parseInt('mjha1234', 36));

    const id = await service.saveApi(apiRun('ok'));

    expect(id).toBe('r-mjha1234-5678ab');
    expect((await service.get(id!))?.id).toBe(id);
  });

  it('continua mascarando telefone no conteúdo gravado', async () => {
    const id = await service.saveApi(apiRun('ligar para (62) 99999-1234'));

    const saved = await service.get(id!);
    expect(saved?.api?.response?.body).toBe('ligar para [TELEFONE]');
  });
});
