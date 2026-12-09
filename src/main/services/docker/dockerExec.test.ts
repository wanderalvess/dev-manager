import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';
import { withoutHostShell, DockerExecRunner, validateExecRequest, EXEC_MAX_COMMAND, resolveExecRequest, resolveReadOnlyExec } from './dockerExec';
import type { DockerContext } from './dockerContext';

function fakeChild() {
  const child: any = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.kill = vi.fn(() => setImmediate(() => child.emit('close', null)));
  return child;
}

function setup(limits = { timeoutMs: 1000, maxBytes: 1024 }) {
  const ctx = {
    isValidContainerId: (id: string) => /^[a-z0-9-]+$/.test(id),
    resolveCommandAndArgs: vi.fn(async (sub: string, args: string[]) => ({ binary: 'docker', finalArgs: [sub, ...args] }))
  } as unknown as DockerContext;
  const children: any[] = [];
  const spawnFn = vi.fn(() => {
    const c = fakeChild();
    children.push(c);
    return c;
  });
  return { runner: new DockerExecRunner(ctx, spawnFn as any, limits), spawnFn, children, ctx };
}

const tick = () => new Promise((r) => setImmediate(r));

describe('validateExecRequest', () => {
  const ok = () => true;
  it.each([
    [{ containerId: 'x', command: '' }, 'Comando vazio.'],
    [{ containerId: 'x', command: 'a'.repeat(EXEC_MAX_COMMAND + 1) }, `Comando maior que ${EXEC_MAX_COMMAND} caracteres.`],
    [{ containerId: 'x', command: 'ls', shell: 'powershell' }, 'Shell não suportado (use bash, sh ou zsh).'],
    [{ containerId: 'x', command: 'ls\0' }, 'Comando com caractere nulo.']
  ])('%j', (req, msg) => {
    expect(validateExecRequest(req as any, ok)).toBe(msg);
  });
  it('id inválido', () => {
    expect(validateExecRequest({ containerId: 'x;y', command: 'ls' }, () => false)).toBe('Identificador de container inválido.');
  });
});

describe('DockerExecRunner', () => {
  it('monta docker exec <id> <shell> -lc <comando> e junta stdout/stderr', async () => {
    const { runner, spawnFn, children } = setup();
    const chunks: string[] = [];
    const p = runner.run('r1', { containerId: 'abc', command: 'ls -la', shell: 'bash' }, (c) => chunks.push(c));
    await tick();
    expect((spawnFn.mock.calls[0] as unknown[])[1]).toEqual(['exec', 'abc', 'bash', '-lc', 'ls -la']);
    children[0].stdout.emit('data', Buffer.from('a\n'));
    children[0].stderr.emit('data', 'b\n');
    children[0].emit('close', 0);
    const res = await p;
    expect(res).toMatchObject({ success: true, output: 'a\nb\n', exitCode: 0, truncated: false });
    expect(chunks).toEqual(['a\n', 'b\n']);
  });

  it('pedido inválido não abre processo', async () => {
    const { runner, spawnFn } = setup();
    const res = await runner.run('r1', { containerId: 'abc', command: '  ' });
    expect(res.success).toBe(false);
    expect(spawnFn).not.toHaveBeenCalled();
  });

  it('corta a saída no limite e mata o processo', async () => {
    const { runner, children } = setup({ timeoutMs: 1000, maxBytes: 10 });
    const p = runner.run('r1', { containerId: 'abc', command: 'yes' });
    await tick();
    children[0].stdout.emit('data', 'x'.repeat(20));
    const res = await p;
    expect(res.truncated).toBe(true);
    expect(children[0].kill).toHaveBeenCalled();
    expect(res.output).toContain('saída cortada');
  });

  it('interrompe ao passar do tempo', async () => {
    vi.useFakeTimers();
    const { runner, children } = setup({ timeoutMs: 50, maxBytes: 1024 });
    const p = runner.run('r1', { containerId: 'abc', command: 'sleep 99' });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(60);
    children[0].emit('close', null);
    const res = await p;
    vi.useRealTimers();
    expect(res).toMatchObject({ success: false, timedOut: true });
  });

  it('cancelar marca cancelled', async () => {
    const { runner } = setup();
    const p = runner.run('r1', { containerId: 'abc', command: 'sleep 9' });
    await tick();
    expect(runner.cancel('r1')).toBe(true);
    const res = await p;
    expect(res).toMatchObject({ success: false, cancelled: true });
    expect(runner.cancel('r1')).toBe(false);
  });
});

describe('resolveExecRequest / resolveReadOnlyExec', () => {
  it('Electron: texto livre passa; catálogo resolve o comando; destrutivo e id desconhecido não', () => {
    expect(resolveExecRequest({ containerId: 'a', command: 'ls', shell: 'bash' })).toEqual({ containerId: 'a', command: 'ls', shell: 'bash' });
    expect(resolveExecRequest({ containerId: 'a', suggestionId: 'df' })).toEqual({ containerId: 'a', command: 'df -h', shell: 'sh' });
    expect(resolveExecRequest({ containerId: 'a', suggestionId: 'xyz' })).toHaveProperty('error');
    expect(resolveExecRequest(undefined)).toHaveProperty('error');
  });

  it('servidor/MCP: só leitura por id, nunca texto', () => {
    expect(resolveReadOnlyExec('a', 'df')).toEqual({ req: { containerId: 'a', command: 'df -h', shell: 'sh' }, mask: false });
    expect(resolveReadOnlyExec('a', 'env')).toMatchObject({ mask: true });
    expect(resolveReadOnlyExec('a', 'wta-log-info')).toHaveProperty('error');
    expect(resolveReadOnlyExec('a', 'ls -la')).toHaveProperty('error');
    expect(resolveReadOnlyExec('a', undefined)).toHaveProperty('error');
  });
});

describe('withoutHostShell', () => {
  it('troca -- por --exec só no wsl, sem mexer no resto', () => {
    expect(withoutHostShell('wsl', ['-d', 'u', '--', 'docker', 'exec', 'c', 'sh', '-lc', 'echo $(id -un)'])).toEqual([
      '-d', 'u', '--exec', 'docker', 'exec', 'c', 'sh', '-lc', 'echo $(id -un)'
    ]);
    expect(withoutHostShell('docker', ['exec', 'c', '--'])).toEqual(['exec', 'c', '--']);
    expect(withoutHostShell('wsl', ['-d', 'u', 'docker'])).toEqual(['-d', 'u', 'docker']);
  });

  it('o runner usa --exec quando o motor é o wsl', async () => {
    const ctx = {
      isValidContainerId: () => true,
      resolveCommandAndArgs: async (sub: string, args: string[]) => ({ binary: 'wsl', finalArgs: ['-d', 'u', '--', 'docker', sub, ...args] })
    } as unknown as DockerContext;
    const spawnFn = vi.fn(() => {
      const c = fakeChild();
      setImmediate(() => c.emit('close', 0));
      return c;
    });
    await new DockerExecRunner(ctx, spawnFn as any).run('r', { containerId: 'abc', command: 'echo $HOME' });
    expect((spawnFn.mock.calls[0] as unknown[])[1]).toEqual(['-d', 'u', '--exec', 'docker', 'exec', 'abc', 'sh', '-lc', 'echo $HOME']);
  });
});
