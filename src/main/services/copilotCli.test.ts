import path from 'path';
import { describe, expect, it } from 'vitest';
import { buildCopilotPrompt, copilotEntry, copilotArgs, runCopilotCli, COPILOT_PROMPT_MAX } from './copilotCli';

describe('copilotCli', () => {
  it('monta o prompt com papéis e preserva a ordem', () => {
    const p = buildCopilotPrompt([
      { role: 'system', content: 'Seja curto' },
      { role: 'user', content: 'Oi' },
      { role: 'assistant', content: 'Olá' }
    ]);
    expect(p).toBe('Instruções: Seja curto\n\nUsuário: Oi\n\nAssistente: Olá');
  });

  it('nega ferramentas e não pede confirmação; só passa --model quando definido', () => {
    const args = copilotArgs('/x/npm-loader.js', 'oi', 'auto');
    expect(args).toContain('--no-ask-user');
    expect(args).toContain('--deny-tool=shell');
    expect(args).toContain('--deny-tool=write');
    expect(args.some((a) => a.startsWith('--model'))).toBe(false);
    expect(copilotArgs('/x', 'oi', 'claude-haiku-4.5')).toContain('--model=claude-haiku-4.5');
  });

  it('recusa pergunta maior que o limite da linha de comando, sem chamar a CLI', async () => {
    await expect(
      runCopilotCli({ id: '1', name: 'c', provider: 'copilot-cli', model: 'auto', enabled: true }, [{ role: 'user', content: 'x'.repeat(COPILOT_PROMPT_MAX + 1) }], 1000)
    ).rejects.toThrow(/Pergunta grande demais/);
  });

  it('acha o Copilot instalado no prefixo do npm que está no PATH (Node fora de %APPDATA%)', () => {
    // Sem letra de unidade: no Linux o ":" é o separador do PATH.
    const nodeDir = path.join(path.sep, 'Program Files', 'node-v22.22.1');
    const loader = path.join(nodeDir, 'node_modules', '@github', 'copilot', 'npm-loader.js');
    const env = { APPDATA: path.join('C:', 'Users', 'u', 'AppData', 'Roaming'), PATH: [path.join(path.sep, 'Windows'), nodeDir].join(path.delimiter) };
    expect(copilotEntry(env, (p) => p === loader)).toBe(loader);
  });

  it('prefere %APPDATA%\\npm e devolve null quando não acha', () => {
    const appdata = path.join('C:', 'AppData');
    const loader = path.join(appdata, 'npm', 'node_modules', '@github', 'copilot', 'npm-loader.js');
    expect(copilotEntry({ APPDATA: appdata, PATH: '/x' }, (p) => p === loader || p.startsWith('/x'))).toBe(loader);
    expect(copilotEntry({ PATH: '' }, () => false)).toBeNull();
  });
});
