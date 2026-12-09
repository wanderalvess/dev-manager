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
    expect(schema.safeParse({}).success).toBe(false);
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
