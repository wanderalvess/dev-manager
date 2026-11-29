import { EventEmitter } from 'events';
import { PassThrough } from 'stream';
import { describe, expect, it, vi } from 'vitest';
import { buildCopilotArgs, runCopilot, validateCopilotConfig, type SpawnFn } from './copilotCli';

interface FakeBehavior {
  stdout?: string;
  stderr?: string;
  code?: number;
  error?: NodeJS.ErrnoException;
  hang?: boolean;
}

function fakeSpawn(behavior: FakeBehavior) {
  const calls: { command: string; args: string[]; options: unknown; stdin: string }[] = [];
  const spawnFn: SpawnFn = (command, args, options) => {
    const child = new EventEmitter() as EventEmitter & { stdin: PassThrough; stdout: PassThrough; stderr: PassThrough; kill: () => void };
    child.stdin = new PassThrough();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.kill = vi.fn();
    const call = { command, args, options, stdin: '' };
    calls.push(call);
    child.stdin.on('data', (c: Buffer) => (call.stdin += c.toString()));
    setImmediate(() => {
      if (behavior.error) return child.emit('error', behavior.error);
      if (behavior.hang) return;
      if (behavior.stdout) child.stdout.write(behavior.stdout);
      if (behavior.stderr) child.stderr.write(behavior.stderr);
      child.emit('close', behavior.code ?? 0);
    });
    return child as never;
  };
  return { spawnFn, calls };
}

describe('buildCopilotArgs', () => {
  it('desliga as ferramentas do agente e nunca coloca o prompt nos argumentos', () => {
    const args = buildCopilotArgs();
    expect(args).toContain('-s');
    expect(args).toContain('--no-ask-user');
    expect(args).toContain('--no-custom-instructions');
    const excluded = args.find((a) => a.startsWith('--excluded-tools='))!;
    for (const tool of ['bash', 'powershell', 'create', 'edit', 'web_fetch']) expect(excluded).toContain(tool);
    expect(args.some((a) => a.startsWith('--model'))).toBe(false);
    expect(buildCopilotArgs('claude-sonnet-5.5')).toContain('--model=claude-sonnet-5.5');
  });
});

describe('validateCopilotConfig', () => {
  it('aceita vazio e caminhos comuns', () => {
    expect(validateCopilotConfig({})).toBeNull();
    expect(validateCopilotConfig({ command: 'C:\\Users\\Fulano\\AppData\\Roaming\\npm\\copilot.cmd', model: 'gpt-5.4' })).toBeNull();
  });

  it('recusa caracteres de shell no caminho e modelo estranho', () => {
    expect(validateCopilotConfig({ command: 'copilot & calc' })).toMatch(/inválido/);
    expect(validateCopilotConfig({ command: 'copilot;rm' })).toMatch(/inválido/);
    expect(validateCopilotConfig({ command: '\\\\servidor\\x\\copilot.exe' })).toMatch(/inválido/);
    expect(validateCopilotConfig({ model: 'x --allow-all-tools' })).toMatch(/modelo/i);
  });
});

describe('runCopilot', () => {
  it('manda o prompt pela entrada padrão e devolve a resposta', async () => {
    const { spawnFn, calls } = fakeSpawn({ stdout: ' Resposta [1] \n' });
    const out = await runCopilot('Pergunta com `crase`, "aspas" e $VAR & mais', { model: 'gpt-5.4' }, spawnFn);

    expect(out).toBe('Resposta [1]');
    expect(calls[0].stdin).toBe('Pergunta com `crase`, "aspas" e $VAR & mais');
    expect(calls[0].args.join(' ')).not.toContain('Pergunta');
    expect(calls[0].args).toContain('--model=gpt-5.4');
  });

  it('traduz executável ausente, falta de login, saída vazia e erro genérico', async () => {
    const enoent = Object.assign(new Error('spawn'), { code: 'ENOENT' });
    await expect(runCopilot('oi', {}, fakeSpawn({ error: enoent }).spawnFn)).rejects.toThrow(/npm install -g @github\/copilot/);
    await expect(runCopilot('oi', {}, fakeSpawn({ code: 1, stderr: 'Error: not logged in' }).spawnFn)).rejects.toThrow(/copilot login/);
    await expect(runCopilot('oi', {}, fakeSpawn({ code: 0, stdout: '  ' }).spawnFn)).rejects.toThrow(/vazio/);
    await expect(runCopilot('oi', {}, fakeSpawn({ code: 1, stderr: "'copilot' não é reconhecido como um comando" }).spawnFn)).rejects.toThrow(/npm install -g/);
    await expect(runCopilot('oi', {}, fakeSpawn({ code: 9009 }).spawnFn)).rejects.toThrow(/npm install -g/);
    await expect(runCopilot('oi', {}, fakeSpawn({ code: 2, stderr: 'boom' }).spawnFn)).rejects.toThrow(/código 2.*boom/);
  });

  it('desiste e mata o processo quando passa do tempo limite', async () => {
    const { spawnFn } = fakeSpawn({ hang: true });
    await expect(runCopilot('oi', { timeoutMs: 20 }, spawnFn)).rejects.toThrow(/não respondeu/);
  });

  it('recusa config inválida e pergunta vazia sem iniciar nenhum processo', async () => {
    const { spawnFn, calls } = fakeSpawn({ stdout: 'x' });
    await expect(runCopilot('oi', { command: 'a & b' }, spawnFn)).rejects.toThrow(/inválido/);
    await expect(runCopilot('   ', {}, spawnFn)).rejects.toThrow(/vazia/);
    expect(calls).toHaveLength(0);
  });
});
