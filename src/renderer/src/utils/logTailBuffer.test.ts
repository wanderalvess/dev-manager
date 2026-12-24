import { describe, expect, it } from 'vitest';
import { appendCapped, applyChunk, queueChunk, resolveActiveSourceId } from './logTailBuffer';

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
