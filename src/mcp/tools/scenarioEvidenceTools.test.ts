import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ScenarioEvidenceService } from '../../main/services/ScenarioEvidenceService';
import { registerScenarioEvidenceTools } from './scenarioEvidenceTools';

type ToolHandler = (args: Record<string, unknown>) => Promise<unknown>;

function fakeServer() {
  const handlers = new Map<string, ToolHandler>();
  const configs = new Map<string, Record<string, unknown>>();
  const server = {
    registerTool: (name: string, config: Record<string, unknown>, handler: ToolHandler) => {
      configs.set(name, config);
      handlers.set(name, handler);
    }
  } as unknown as McpServer;
  return { server, handlers, configs };
}

describe('registerScenarioEvidenceTools', () => {
  it('saves an API run with metadata and returns the persisted evidence result', async () => {
    const result = { historyRunId: 'run-1', session: { id: 'session-1' }, evidencePath: 'evidencias', reportPath: 'relatorio.html', alreadySaved: false };
    const saveRunAsEvidence = vi.fn().mockResolvedValue(result);
    const service = { saveRunAsEvidence } as unknown as Pick<ScenarioEvidenceService, 'saveRunAsEvidence' | 'saveRunsAsCombinedEvidence'>;
    const ok = vi.fn((data: unknown) => ({ data }));
    const fail = vi.fn((message: string) => ({ error: message }));
    const { server, handlers, configs } = fakeServer();

    registerScenarioEvidenceTools(server, { scenarioEvidenceService: service, ok, fail });
    const handler = handlers.get('qa_save_scenario_run_as_evidence');

    expect(handler).toBeDefined();
    const config = configs.get('qa_save_scenario_run_as_evidence');
    expect(config).toBeDefined();
    const schema = z.object(config!.inputSchema as z.ZodRawShape);
    // executionId e executionIds são opcionais no schema; sem nenhum dos dois o handler recusa.
    expect(schema.safeParse({ executionIds: [] }).success).toBe(false);
    expect(schema.safeParse({ executionIds: ['run-1', 'run-2'], mode: 'single' }).success).toBe(true);
    expect(schema.safeParse({ executionIds: ['run-1'], mode: 'other' }).success).toBe(false);
    expect(schema.safeParse({ executionId: 'run-1' }).success).toBe(true);
    expect(schema.safeParse({ executionId: 'run-1', kind: 'dev' }).success).toBe(true);
    expect(schema.safeParse({
      executionId: 'run-1',
      issueKey: 'WT-123',
      kind: 'qa',
      responsible: 'Analista',
      version: '1.2.3'
    }).success).toBe(true);
    expect(schema.safeParse({ executionId: 'run-1', kind: 'other' }).success).toBe(false);
    expect(config?.description).toContain('idempotente');
    await expect(handler!({
      executionId: 'dm-request-1',
      issueKey: 'WT-123',
      kind: 'qa',
      responsible: 'Analista',
      version: '1.2.3'
    })).resolves.toEqual({ data: result });
    expect(saveRunAsEvidence).toHaveBeenCalledWith('dm-request-1', {
      issueKey: 'WT-123',
      kind: 'qa',
      responsible: 'Analista',
      version: '1.2.3'
    });
    expect(ok).toHaveBeenCalledWith(result);
    expect(fail).not.toHaveBeenCalled();
  });

  it('rejects a call without executionId or executionIds', async () => {
    const service = { saveRunAsEvidence: vi.fn() } as unknown as Pick<ScenarioEvidenceService, 'saveRunAsEvidence' | 'saveRunsAsCombinedEvidence'>;
    const fail = vi.fn((message: string) => ({ error: message }));
    const { server, handlers } = fakeServer();
    registerScenarioEvidenceTools(server, { scenarioEvidenceService: service, ok: vi.fn(), fail });
    await handlers.get('qa_save_scenario_run_as_evidence')!({});
    expect(fail).toHaveBeenCalledWith('Informe executionId ou executionIds.');
  });

  it('combines several runs into a single evidence when mode is single', async () => {
    const combined = { historyRunId: 'run-1,run-2', session: { id: 's' }, evidencePath: 'e', reportPath: 'r', alreadySaved: false };
    const saveRunsAsCombinedEvidence = vi.fn().mockResolvedValue(combined);
    const saveRunAsEvidence = vi.fn();
    const service = { saveRunAsEvidence, saveRunsAsCombinedEvidence } as unknown as Pick<ScenarioEvidenceService, 'saveRunAsEvidence' | 'saveRunsAsCombinedEvidence'>;
    const ok = vi.fn((data: unknown) => ({ data }));
    const { server, handlers } = fakeServer();
    registerScenarioEvidenceTools(server, { scenarioEvidenceService: service, ok, fail: vi.fn() });
    await handlers.get('qa_save_scenario_run_as_evidence')!({ executionIds: ['run-1', 'run-2'], mode: 'single', title: 'DDW-1', saveJson: true });
    expect(saveRunsAsCombinedEvidence).toHaveBeenCalledWith(['run-1', 'run-2'], expect.objectContaining({ title: 'DDW-1', saveJson: true }));
    expect(saveRunAsEvidence).not.toHaveBeenCalled();
    expect(ok).toHaveBeenCalledWith({ mode: 'single', evidences: [combined] });
  });

  it('mode compare chama a evidência única como antes x depois e repassa fields', async () => {
    const combined = { historyRunId: 'run-1,run-2', session: { id: 's' }, evidencePath: 'e', reportPath: 'r', alreadySaved: false };
    const saveRunsAsCombinedEvidence = vi.fn().mockResolvedValue(combined);
    const service = { saveRunAsEvidence: vi.fn(), saveRunsAsCombinedEvidence } as unknown as Pick<ScenarioEvidenceService, 'saveRunAsEvidence' | 'saveRunsAsCombinedEvidence'>;
    const ok = vi.fn((data: unknown) => ({ data }));
    const fail = vi.fn((message: string) => ({ error: message }));
    const { server, handlers, configs } = fakeServer();
    registerScenarioEvidenceTools(server, { scenarioEvidenceService: service, ok, fail });
    const schema = z.object(configs.get('qa_save_scenario_run_as_evidence')!.inputSchema as z.ZodRawShape);
    expect(schema.safeParse({ executionIds: ['a', 'b'], mode: 'compare', fields: ['data.lote'] }).success).toBe(true);

    await handlers.get('qa_save_scenario_run_as_evidence')!({ executionIds: ['run-1', 'run-2'], mode: 'compare', fields: ['data.lote'] });
    expect(saveRunsAsCombinedEvidence).toHaveBeenCalledWith(['run-1', 'run-2'], expect.objectContaining({ compare: true, fields: ['data.lote'] }));
    expect(ok).toHaveBeenCalledWith({ mode: 'compare', evidences: [combined] });

    await handlers.get('qa_save_scenario_run_as_evidence')!({ executionIds: ['run-1', 'run-2', 'run-3'], mode: 'compare' });
    expect(fail).toHaveBeenCalledWith(expect.stringContaining('exatamente 2'));

    fail.mockClear();
    await handlers.get('qa_save_scenario_run_as_evidence')!({ executionId: 'run-1', mode: 'compare' });
    expect(fail).toHaveBeenCalledWith(expect.stringContaining('exatamente 2'));
  });

  it('saves one evidence per run when mode is separate', async () => {
    const saveRunAsEvidence = vi.fn().mockImplementation(async (id: string) => ({ historyRunId: id }));
    const service = { saveRunAsEvidence, saveRunsAsCombinedEvidence: vi.fn() } as unknown as Pick<ScenarioEvidenceService, 'saveRunAsEvidence' | 'saveRunsAsCombinedEvidence'>;
    const ok = vi.fn((data: unknown) => ({ data }));
    const { server, handlers } = fakeServer();
    registerScenarioEvidenceTools(server, { scenarioEvidenceService: service, ok, fail: vi.fn() });
    await handlers.get('qa_save_scenario_run_as_evidence')!({ executionIds: ['a', 'b'] });
    expect(saveRunAsEvidence).toHaveBeenCalledTimes(2);
    expect(ok).toHaveBeenCalledWith({ mode: 'separate', evidences: [{ historyRunId: 'a' }, { historyRunId: 'b' }] });
  });

  it('forwards persistence failures through the MCP error response', async () => {
    const saveRunAsEvidence = vi.fn().mockRejectedValue(new Error('Não foi possível gravar o índice.'));
    const service = { saveRunAsEvidence } as unknown as Pick<ScenarioEvidenceService, 'saveRunAsEvidence' | 'saveRunsAsCombinedEvidence'>;
    const ok = vi.fn((data: unknown) => ({ data }));
    const fail = vi.fn((message: string) => ({ error: message }));
    const { server, handlers } = fakeServer();

    registerScenarioEvidenceTools(server, { scenarioEvidenceService: service, ok, fail });
    const handler = handlers.get('qa_save_scenario_run_as_evidence');

    await expect(handler!({ executionId: 'run-1' })).resolves.toEqual({ error: 'Não foi possível gravar o índice.' });
    expect(fail).toHaveBeenCalledWith('Não foi possível gravar o índice.');
    expect(ok).not.toHaveBeenCalled();
  });
});
