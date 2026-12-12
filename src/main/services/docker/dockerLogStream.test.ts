import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';
import { DockerLogStreams, buildLogStreamArgs, MAX_LOG_STREAMS } from './dockerLogStream';
import type { DockerContext } from './dockerContext';

function fakeChild() {
  const child: any = new EventEmitter();
  child.stdout = Object.assign(new EventEmitter(), { setEncoding: vi.fn() });
  child.stderr = Object.assign(new EventEmitter(), { setEncoding: vi.fn() });
  child.kill = vi.fn(() => child.emit('close', null));
  return child;
}

function setup(valid = true) {
  const ctx = {
    isValidContainerId: vi.fn(() => valid),
    resolveCommandAndArgs: vi.fn(async (sub: string, args: string[]) => ({ binary: 'docker', finalArgs: [sub, ...args] }))
  } as unknown as DockerContext;
  const children: any[] = [];
  const spawnFn = vi.fn(() => {
    const c = fakeChild();
    children.push(c);
    return c;
  });
  return { streams: new DockerLogStreams(ctx, spawnFn as any), spawnFn, children };
}

describe('buildLogStreamArgs', () => {
  it('limita linhas e só repassa since válido', () => {
    expect(buildLogStreamArgs('abc', 99999, '5m')).toEqual(['-f', '--tail', '5000', '--timestamps', '--since', '5m', 'abc']);
    expect(buildLogStreamArgs('abc', 100, '1h; rm')).toEqual(['-f', '--tail', '100', '--timestamps', 'abc']);
  });
});

describe('DockerLogStreams', () => {
  it('rejeita id inválido sem abrir processo', async () => {
    const { streams, spawnFn } = setup(false);
    await expect(streams.start('x', 10, undefined, { onData: vi.fn(), onEnd: vi.fn() })).rejects.toThrow();
    expect(spawnFn).not.toHaveBeenCalled();
  });

  it('repassa stdout e stderr e avisa o fim uma vez', async () => {
    const { streams, children } = setup();
    const onData = vi.fn();
    const onEnd = vi.fn();
    await streams.start('abc', 10, undefined, { onData, onEnd });
    children[0].stdout.emit('data', 'a\n');
    children[0].stderr.emit('data', 'b\n');
    children[0].emit('close', 0);
    children[0].emit('error', new Error('x'));
    expect(onData.mock.calls.map((c) => c[0])).toEqual(['a\n', 'b\n']);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith(0);
    expect(streams.size).toBe(0);
  });

  it('stop mata o processo; id desconhecido não faz nada', async () => {
    const { streams, children } = setup();
    const id = await streams.start('abc', 10, undefined, { onData: vi.fn(), onEnd: vi.fn() });
    expect(streams.stop(id)).toBe(true);
    expect(children[0].kill).toHaveBeenCalled();
    expect(streams.stop(id)).toBe(false);
  });

  it(`fecha o mais antigo ao passar de ${MAX_LOG_STREAMS} streams`, async () => {
    const { streams, children } = setup();
    for (let i = 0; i <= MAX_LOG_STREAMS; i++) await streams.start('abc', 10, undefined, { onData: vi.fn(), onEnd: vi.fn() });
    expect(children[0].kill).toHaveBeenCalled();
    expect(streams.size).toBe(MAX_LOG_STREAMS);
  });
});
