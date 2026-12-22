import { describe, expect, it } from 'vitest';
import { buildQaPrompt, missingQaPromptFields } from './qaPrompts';
import { parseMcpConfigFile } from './mcpHub';

describe('buildQaPrompt', () => {
  it('monta o prompt de bug com responsável, issue e descrição', () => {
    const p = buildQaPrompt('bug', { issue: 'https://x/browse/DDWMISSI-1', developer: 'ana', description: 'botão some' });
    expect(p).toBe('Crie os seguintes bugs para o responsável ana, na issue https://x/browse/DDWMISSI-1, segue os bugs: \nbotão some');
  });

  it('usa marcadores quando o campo está vazio', () => {
    expect(buildQaPrompt('casos', { issue: '' })).toContain('(' + '{ISSUE}' + ')');
    expect(buildQaPrompt('automacao', { issue: '' })).toContain('{CICLO_URL}');
  });

  it('lista só os campos que o tipo usa e que virariam marcador', () => {
    expect(missingQaPromptFields('bug', { issue: 'X-1', developer: ' ' })).toEqual(['Responsável', 'Bugs em linguagem natural']);
    expect(missingQaPromptFields('automacao', { issue: '' })).toEqual(['Ciclo de teste']);
    for (const kind of ['bug', 'casos', 'automacao', 'fim-a-fim'] as const) {
      const full = { issue: 'X-1', developer: 'ana', description: 'd', cycle: 'c' };
      expect(missingQaPromptFields(kind, full)).toEqual([]);
      expect(buildQaPrompt(kind, full)).not.toMatch(/\{/);
    }
  });

  it('casos e fim a fim citam a skill e o tipo da sub-tarefa', () => {
    const casos = buildQaPrompt('casos', { issue: 'DDWMISSI-1' });
    expect(casos).toContain('skills\\gerar-caso-teste\\SKILL.md');
    expect(casos).toContain('[Execução de TI (Sub-tarefa)]');
    expect(buildQaPrompt('fim-a-fim', { issue: 'DDWMISSI-1', description: 'login' })).toContain('com base em: login');
  });
});

describe('parseMcpConfigFile', () => {
  it('lê o formato do VS Code (servers) com URL e cabeçalhos de requestInit', () => {
    const out = parseMcpConfigFile(
      { servers: { jira: { type: 'http', url: 'https://m/mcp', requestInit: { headers: { Authorization: 'Bearer t' } } } } },
      'arquivo'
    );
    expect(out).toEqual([{ id: '', name: 'jira', origin: 'arquivo', enabled: true, transport: 'http', url: 'https://m/mcp', headers: { Authorization: 'Bearer t' } }]);
  });

  it('lê o formato do Claude (mcpServers) e stdio com comando', () => {
    const out = parseMcpConfigFile({ mcpServers: { zephyr: { command: 'node', args: ['a.js'], env: { K: 'v' } } } }, 'f');
    expect(out[0]).toMatchObject({ name: 'zephyr', transport: 'stdio', command: 'node', args: ['a.js'], env: { K: 'v' } });
  });

  it('ignora entradas sem URL nem comando e arquivos sem a chave certa', () => {
    expect(parseMcpConfigFile({ servers: { vazio: { type: 'x' } } }, 'f')).toEqual([]);
    expect(parseMcpConfigFile({ outra: {} }, 'f')).toEqual([]);
    expect(parseMcpConfigFile(null, 'f')).toEqual([]);
  });
});
