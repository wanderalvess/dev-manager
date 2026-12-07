import { describe, expect, it } from 'vitest';
import { buildCopilotPrompt, copilotArgs, runCopilotCli, COPILOT_PROMPT_MAX } from './copilotCli';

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
});
