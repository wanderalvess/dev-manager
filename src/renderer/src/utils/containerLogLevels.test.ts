import { describe, it, expect } from 'vitest';
import { parseLogLevel, classifyLogLines, countLevels, filterLeveledLines, findMatchIndices, splitHighlight, stepMatch, logStartWasLost } from './containerLogLevels';

describe('parseLogLevel', () => {
  it.each([
    ['2026-12-08 10:00:00,123 | DEBUG | pipe-1 | org.x | 12 - msg', 'DEBUG'],
    ['2026-12-08 10:00:00,123 | TRACE | pipe-1 | org.x | msg', 'TRACE'],
    ['2026-12-08 10:00:00,123 | ERROR | main | org.x | falhou', 'ERROR'],
    ['2026-12-08 10:00:00 WARN  [main] algo', 'WARN'],
    ['[INFO] Building', 'INFO'],
    ['SEVERE: deu ruim', 'ERROR'],
    ['WARNING: cuidado', 'WARN'],
    ['java.lang.NullPointerException: x', 'ERROR'],
    ['Exception in thread "main" java.lang.Error', 'ERROR']
  ])('%s → %s', (line, level) => {
    expect(parseLogLevel(line)).toBe(level);
  });

  it('não pega "error" minúsculo no meio da frase', () => {
    expect(parseLogLevel('nenhum error encontrado')).toBeNull();
    expect(parseLogLevel('ERRORS=0')).toBeNull();
  });
});

describe('classifyLogLines', () => {
  it('stack trace herda o nível da linha anterior', () => {
    const out = classifyLogLines([
      'x | INFO | a',
      'x | ERROR | falhou',
      'java.lang.IllegalStateException: boom',
      '\tat org.x.Y.z(Y.java:10)',
      'Caused by: java.io.IOException',
      'x | DEBUG | depois'
    ]);
    expect(out.map((l) => l.level)).toEqual(['INFO', 'ERROR', 'ERROR', 'ERROR', 'ERROR', 'DEBUG']);
  });

  it('linhas antes de qualquer nível ficam sem nível', () => {
    expect(classifyLogLines(['iniciando', 'x | INFO | ok'])[0].level).toBeNull();
  });
});

describe('countLevels e filterLeveledLines', () => {
  const lines = classifyLogLines(['solta', 'a | TRACE | t', 'a | DEBUG | d', 'a | INFO | i', 'a | ERROR | e', '\tat x']);

  it('conta por nível', () => {
    expect(countLevels(lines)).toEqual({ ERROR: 2, WARN: 0, INFO: 1, DEBUG: 1, TRACE: 1, none: 1 });
  });

  it('oculta DEBUG/TRACE mas mantém linhas sem nível', () => {
    const out = filterLeveledLines(lines, new Set(['DEBUG', 'TRACE'] as const), '');
    expect(out.map((l) => l.text)).toEqual(['solta', 'a | INFO | i', 'a | ERROR | e', '\tat x']);
  });

  it('combina com texto sem diferenciar maiúsculas', () => {
    expect(filterLeveledLines(lines, new Set(), 'error').map((l) => l.text)).toEqual(['a | ERROR | e']);
  });
});

describe('busca no log', () => {
  const lines = classifyLogLines(['a ERRO x', 'b', 'c erro erro']);

  it('acha as linhas e navega em círculo', () => {
    expect(findMatchIndices(lines, 'erro')).toEqual([0, 2]);
    expect(stepMatch(-1, 2, 1)).toBe(0);
    expect(stepMatch(1, 2, 1)).toBe(0);
    expect(stepMatch(0, 2, -1)).toBe(1);
    expect(stepMatch(0, 0, 1)).toBe(-1);
  });

  it('quebra em trechos destacados', () => {
    expect(splitHighlight('c erro ERRO', 'erro')).toEqual([
      { text: 'c ', match: false },
      { text: 'erro', match: true },
      { text: ' ', match: false },
      { text: 'ERRO', match: true }
    ]);
    expect(splitHighlight('abc', '')).toEqual([{ text: 'abc', match: false }]);
  });
});

describe('logStartWasLost', () => {
  const created = '2026-12-01 10:00:00 -0300 -03';
  it('avisa quando o log começa bem depois da criação e veio menos que o pedido', () => {
    expect(logStartWasLost('2026-12-08T10:00:00.1Z x', created, 50, 200)).toBe(true);
  });
  it('não avisa quando veio o pedido inteiro (é só o fim do log)', () => {
    expect(logStartWasLost('2026-12-08T10:00:00Z x', created, 200, 200)).toBe(false);
  });
  it('não avisa quando o log começa na criação', () => {
    expect(logStartWasLost('2026-12-01T13:00:10Z x', created, 50, 200)).toBe(false);
  });
  it('datas inválidas não avisam', () => {
    expect(logStartWasLost('sem data', created, 1, 200)).toBe(false);
  });
});
