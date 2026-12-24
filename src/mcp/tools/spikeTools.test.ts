import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { EvidenceService } from '../../main/services/EvidenceService';
import type { AppSettings } from '../../shared/types';
import type { SpikeView } from '../../shared/spikeView';
import { annotationsFor, isToolAllowed } from '../toolSafety';
import { mcpUsageInfo } from '../usageTracking';
import { registerSpikeTools, spikeDocumentShape } from './spikeTools';

type Reply = { data?: Record<string, unknown>; error?: string };

describe('tools do documento de Spike', () => {
  let root: string;
  let evidence: EvidenceService;
  let tools: Map<string, (args: Record<string, unknown>) => Promise<Reply>>;
  const call = (name: string, args: Record<string, unknown> = {}) => tools.get(name)!(args);
  const create = async (args: Record<string, unknown> = { title: 'Estudo' }) => {
    const { data, error } = await call('spike_create', args);
    expect(error).toBeUndefined();
    return data as unknown as SpikeView & { folder: string };
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'spike-tools-'));
    tools = new Map();
    evidence = new EvidenceService({
      rootDir: root,
      getSettings: () => ({}) as AppSettings,
      fetchImpl: (() => Promise.reject(new Error('sem rede'))) as unknown as typeof fetch,
      renderPdf: () => Promise.reject(new Error('sem PDF no MCP'))
    });
    const server = { registerTool: (name: string, _c: unknown, handler: never) => tools.set(name, handler) } as unknown as McpServer;
    registerSpikeTools(server, { evidenceService: evidence, ok: (data) => ({ data }), fail: (error) => ({ error }) });
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('monta o rascunho: cria, registra evidência, liga ao achado e gera o HTML', async () => {
    const { doc, folder } = await create();
    const id = doc.sessionId;
    expect(fs.existsSync(folder)).toBe(true);
    const added = await call('spike_add_evidence', { sessionId: id, title: 'Consulta', kind: 'sql', request: 'SELECT 1', response: '1' });
    const stepId = added.data!.stepId as string;
    const updated = await call('spike_update', {
      sessionId: id,
      verdict: 'viable',
      headline: 'Funciona.',
      questions: [{ id: 'q1', text: 'É atômico?', status: 'answered' }],
      sections: { context: 'A', done: 'B', limitations: 'C' },
      findings: [{ title: 'Atômico', found: 'Sim.', proof: 'proven', questionId: 'q1', stepIds: [stepId] }],
      nextSteps: [{ text: 'Nada', kind: 'conclude' }]
    });
    expect(updated.data).toMatchObject({ problems: [] });
    const out = await call('spike_generate_html', { sessionId: id });
    expect(out.data!.pdf).toBeUndefined();
    expect(fs.readFileSync(out.data!.html as string, 'utf-8')).toContain('SELECT 1');
  });

  it('recusa ligação para id que não existe, sem gravar nada', async () => {
    const id = (await create()).doc.sessionId;
    const { error } = await call('spike_update', {
      sessionId: id,
      headline: 'Não pode gravar',
      findings: [{ title: 'X', found: 'Y', proof: 'proven', questionId: 'q9', stepIds: ['nada'] }],
      attachments: ['sumiu.md']
    });
    expect(error).toContain('"q9"');
    expect(error).toContain('"nada"');
    expect(error).toContain('sumiu.md');
    expect(evidence.spike.get(id).doc.headline).toBeUndefined();
  });

  it('usa uma evidência existente e não a apaga quando recusa o segundo Spike', async () => {
    const session = evidence.createSession({ task: 'EXEMPLO-1', title: 'Execuções', kind: 'dev' });
    expect((await create({ evidenceSessionId: session.id })).doc).toMatchObject({ sessionId: session.id, title: 'Execuções' });
    expect((await call('spike_create', { evidenceSessionId: session.id })).error).toContain('já tem');
    expect(evidence.get(session.id).id).toBe(session.id);
  });

  it('não acrescenta evidência a uma sessão que não é Spike e mascara o cabeçalho de autenticação', async () => {
    const plain = evidence.createSession({ task: '', title: 'Comum', kind: 'dev' });
    expect((await call('spike_add_evidence', { sessionId: plain.id, title: 'x', kind: 'text', response: 'y' })).error).toBeTruthy();
    expect(evidence.get(plain.id).steps).toHaveLength(0);
    const id = (await create()).doc.sessionId;
    await call('spike_add_evidence', { sessionId: id, title: 'API', kind: 'api', request: 'GET http://x/y\nAuthorization: Bearer segredo123', response: '{}' });
    expect(JSON.stringify(evidence.get(id))).not.toContain('segredo123');
  });

  it('o schema recusa valores e seções fora da lista', () => {
    const schema = z.object(spikeDocumentShape);
    expect(schema.safeParse({ verdict: 'talvez' }).success).toBe(false);
    expect(schema.safeParse({ sections: { inventada: 'x' } }).success).toBe(false);
    expect(schema.safeParse({ sections: { context: 'x' } }).success).toBe(true);
  });

  it('só as leituras valem no modo somente leitura, e nenhuma tool publica no Jira', () => {
    expect([...tools.keys()].filter((n) => isToolAllowed(n, 'readonly')).sort()).toEqual(['spike_get', 'spike_list']);
    expect([...tools.keys()].some((n) => /publish|jira/.test(n))).toBe(false);
    expect(annotationsFor('spike_update')).toEqual({ readOnlyHint: false, destructiveHint: false });
    expect(mcpUsageInfo('spike_update')?.module).toBe('qa');
  });
});
