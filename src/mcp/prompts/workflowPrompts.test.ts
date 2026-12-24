import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerWorkflowPrompts, workflowPromptTexts } from './workflowPrompts';

const mcpSource = [
  fs.readFileSync(path.join(__dirname, '..', 'index.ts'), 'utf-8'),
  ...fs.readdirSync(path.join(__dirname, '..', 'tools')).map((f) => fs.readFileSync(path.join(__dirname, '..', 'tools', f), 'utf-8')),
  fs.readFileSync(__filename.replace('.test.ts', '.ts'), 'utf-8')
].join('\n');

describe('workflowPrompts', () => {
  it('registra os prompts e a tool de roteiro', () => {
    const server = new McpServer({ name: 't', version: '0' });
    registerWorkflowPrompts(server);
    const internal = server as unknown as { _registeredPrompts: Record<string, unknown>; _registeredTools: Record<string, unknown> };
    expect(Object.keys(internal._registeredPrompts).sort()).toEqual(['documento_spike', 'evidencia_dev', 'planejar_teste_jira']);
    expect(Object.keys(internal._registeredTools)).toEqual(['workflow_get_guide']);
  });

  it('os roteiros só citam tools que existem no servidor', () => {
    const text = workflowPromptTexts.evidenciaDev({ issueKey: 'X-1' }) + workflowPromptTexts.planejarJira({ issueKey: 'X-1' }) + workflowPromptTexts.documentoSpike({ issueKey: 'X-1' });
    const cited = new Set(text.match(/\b[a-z0-9]+_[a-z0-9_]+\b/g) ?? []);
    const notTools = new Set(['evidencia_dev', 'planejar_teste_jira', 'documento_spike', 'previous_test']);
    const missing = [...cited].filter((name) => !notTools.has(name) && !mcpSource.includes(`'${name}'`));
    expect(missing).toEqual([]);
  });

  it('carrega a issue e o repositório no texto', () => {
    const text = workflowPromptTexts.evidenciaDev({ issueKey: 'DDWMISSI-6147', projectPath: 'C:/repo' });
    expect(text).toContain('DDWMISSI-6147');
    expect(text).toContain('C:/repo');
    expect(text).toContain('Não faça commit');
  });
});
