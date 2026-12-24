import { describe, expect, it } from 'vitest';
import { comparableText, compareRows } from './compareRows';

const columns = [{ name: 'NOME', type: 'VARCHAR2(40)' }, { name: 'VALOR', type: 'VARCHAR2(100)' }, { name: 'QT', type: 'NUMBER(10,2)' }];
const run = (source: Record<string, unknown>[], target: Record<string, unknown>[], matchColumns = ['NOME']) =>
  compareRows({ source, target, matchColumns, columns });

describe('comparableText', () => {
  it('número vale pelo valor, não pela escala nem pela forma como o driver entregou', () => {
    for (const same of [10.5, '10.5', '10.500', '010.5']) expect(comparableText(same, 'number')).toBe('10.5');
    for (const zero of [0, -0, '0', '0.00', '.0', '-0']) expect(comparableText(zero, 'number')).toBe('0');
    expect(comparableText('.5', 'number')).toBe('0.5');
    expect(comparableText('-007.10', 'number')).toBe('-7.1');
    expect(comparableText('100', 'number')).toBe('100');
    expect(comparableText('12345678901234567890', 'number')).not.toBe(comparableText('12345678901234567891', 'number'));
  });

  it('texto fica como está: zero à esquerda e espaço contam; vazio não é nulo', () => {
    expect(comparableText('01', 'text')).toBe('01');
    expect(comparableText('S ', 'text')).toBe('S ');
    expect(comparableText('', 'text')).toBe('');
    expect(comparableText(null, 'text')).toBeNull();
    expect(comparableText(undefined, 'number')).toBeNull();
  });
});

describe('compareRows', () => {
  it('separa diferentes, iguais e o que só um lado tem, e lista só as colunas que mudaram', () => {
    const r = run(
      [{ NOME: 'A', VALOR: 'S', QT: 1 }, { NOME: 'B', VALOR: 'S', QT: 2 }, { NOME: 'C', VALOR: null, QT: 3 }],
      [{ NOME: 'B', VALOR: 'N', QT: '2.00' }, { NOME: 'A', VALOR: 'S', QT: 1 }, { NOME: 'D', VALOR: 'S', QT: 4 }]
    );
    expect(r.equal).toBe(1);
    expect(r.different).toEqual([{ key: ['B'], changes: [{ column: 'VALOR', source: 'S', target: 'N' }] }]);
    expect(r.onlySource).toEqual([{ NOME: 'C', VALOR: null, QT: 3 }]);
    expect(r.onlyTarget).toEqual([{ NOME: 'D', VALOR: 'S', QT: 4 }]);
  });

  it('chave repetida em qualquer lado não é comparada', () => {
    const a = { NOME: 'A', VALOR: 'S', QT: 1 };
    expect(run([a], [a, { ...a, VALOR: 'N' }]).duplicate).toEqual({ side: 'target', keys: 1, example: ['A'] });
    expect(run([a, a, a], [a]).duplicate).toEqual({ side: 'source', keys: 1, example: ['A'] });
    expect(run([a, a], [a]).different).toEqual([]);
  });

  it('valores que se parecem quando juntos não viram a mesma chave', () => {
    const r = run([{ NOME: 'A,B', VALOR: 'C' }], [{ NOME: 'A', VALOR: 'B,C' }], ['NOME', 'VALOR']);
    expect(r.onlySource).toHaveLength(1);
    expect(r.onlyTarget).toHaveLength(1);
  });

  it('sem coluna para casar, compara a única linha de cada lado', () => {
    expect(run([{ NOME: 'A', VALOR: 'S', QT: 1 }], [{ NOME: 'A', VALOR: 'N', QT: 1 }], []).different[0].changes).toHaveLength(1);
    expect(run([{ NOME: 'A' }], [], []).onlySource).toHaveLength(1);
  });
});
