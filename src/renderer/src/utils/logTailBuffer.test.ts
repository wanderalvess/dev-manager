import { describe, expect, it } from 'vitest';
import { appendCapped, applyChunk, MAX_BUFFERED_LINES, queueChunk, resolveActiveSourceId } from './logTailBuffer';

const source = (id: string) => ({ id, name: id, filePath: `C:\\logs\\${id}.log` });

describe('appendCapped', () => {
  it('guarda só as últimas linhas do teto', () => {
    expect(appendCapped(['1', '2'], ['3', '4'], 3)).toEqual(['2', '3', '4']);
  });

  it('devolve a mesma lista quando não há linha nova', () => {
    const lines = ['1'];
    expect(appendCapped(lines, [])).toBe(lines);
  });
});

describe('eventos do arquivo', () => {
  it('ao vivo, a rotação recomeça a lista', () => {
    expect(applyChunk(['velha'], { lines: ['x'], truncatedOrRotated: true })).toHaveLength(1);
    expect(applyChunk(['a'], { lines: ['b'] })).toEqual(['a', 'b']);
  });

  it('em pausa, a rotação entra na fila sem descartar o que já chegou', () => {
    const queued = queueChunk(queueChunk(['a'], { lines: ['x'], truncatedOrRotated: true }), { lines: ['b'] });
    expect(queued[0]).toBe('a');
    expect(queued[2]).toBe('b');
    expect(queued).toHaveLength(3);
  });

  it('pausa longa: a fila não cresce sem fim e, ao retomar, ficam as linhas mais novas', () => {
    let queue: string[] = [];
    for (let i = 0; i < 200; i++) queue = queueChunk(queue, { lines: Array.from({ length: 100 }, (_, n) => `linha ${i * 100 + n}`) });
    expect(queue).toHaveLength(MAX_BUFFERED_LINES);
    const resumed = appendCapped(['lida antes da pausa'], queue);
    expect(resumed).toHaveLength(MAX_BUFFERED_LINES);
    expect(resumed[resumed.length - 1]).toBe('linha 19999');
  });
});

describe('resolveActiveSourceId', () => {
  it('mantém o arquivo aberto, depois o salvo, depois o primeiro', () => {
    const sources = [source('a'), source('b')];
    expect(resolveActiveSourceId(sources, 'b', 'a')).toBe('b');
    expect(resolveActiveSourceId(sources, 'sumiu', 'b')).toBe('b');
    expect(resolveActiveSourceId(sources, '', 'sumiu')).toBe('a');
  });

  it('sem arquivos não há nada aberto', () => {
    expect(resolveActiveSourceId([], 'a', 'a')).toBe('');
  });
});
