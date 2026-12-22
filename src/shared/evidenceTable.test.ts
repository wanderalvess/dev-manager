import { describe, expect, it } from 'vitest';
import { checkExpectedResult, compareEvidenceTables, normalizeCell, parseEvidenceTable } from './evidenceTable';
import { evaluateBlock, formatQueryTable } from './evidenceTypes';

describe('parseEvidenceTable', () => {
  it('lê de volta o que formatQueryTable grava, inclusive "|" e vazio no valor', () => {
    const rows = [{ ID: 1, NOME: 'a | b', OBS: '' }, { ID: 22, NOME: null, OBS: 'fim' }];
    expect(parseEvidenceTable(formatQueryTable(['ID', 'NOME', 'OBS'], rows))).toEqual({ columns: ['ID', 'NOME', 'OBS'], rows: [['1', 'a | b', ''], ['22', 'NULL', 'fim']] });
  });

  it('lê uma coluna só e separa o aviso de limite das linhas', () => {
    const t = parseEvidenceTable(formatQueryTable(['A'], [{ A: 1 }], true));
    expect(t?.rows).toEqual([['1']]);
    expect(t?.note).toContain('limitado');
  });

  it('lê colagem do Excel e completa as células vazias do fim', () => {
    expect(parseEvidenceTable('A\tB\r\n1\t\r\n2')).toEqual({ columns: ['A', 'B'], rows: [['1', ''], ['2', '']] });
  });

  it('texto comum não é tabela', () => {
    expect(parseEvidenceTable('ORA-00942: tabela inexistente')).toBeNull();
    expect(parseEvidenceTable('')).toBeNull();
  });
});

describe('normalizeCell', () => {
  it('ignora a forma de escrever o número', () => {
    for (const v of ['597,94', '597.94', '597,940']) expect(normalizeCell(v)).toBe('597.94');
    expect(normalizeCell('1.597,94')).toBe('1597.94');
    expect(normalizeCell(',5')).toBe('0.5');
    expect(normalizeCell('NULL')).toBe('');
  });

  it('não confunde códigos com zero à esquerda nem chaves longas', () => {
    expect(normalizeCell('000')).not.toBe(normalizeCell('0'));
    expect(normalizeCell('35261212345678901234550010000000011000000011')).not.toBe(normalizeCell('35261212345678901234550010000000011000000012'));
  });
});

describe('compareEvidenceTables', () => {
  const actual = { columns: ['PREST', 'VALOR', 'CODCOB'], rows: [['1', '597.94', 'D'], ['2', '10', 'D']] };

  it('confere só as colunas do esperado, em qualquer ordem', () => {
    const c = compareEvidenceTables({ columns: ['valor', 'PREST'], rows: [['597,94', '1'], ['10,00', '2']] }, actual);
    expect(c).toMatchObject({ passed: true, checked: 4, matched: 4 });
    expect(c.cells[0]).toEqual([{ status: 'ok', expected: '1' }, { status: 'ok', expected: '597,94' }, undefined]);
  });

  it('aponta valor divergente, coluna ausente e linha faltando', () => {
    const c = compareEvidenceTables({ columns: ['VALOR', 'X'], rows: [['500', 'a'], ['10', 'a'], ['7', 'a']] }, actual);
    expect(c.passed).toBe(false);
    expect(c.problems).toEqual(['coluna X não veio na consulta', '3 linha(s) esperada(s), 2 obtida(s)', 'linha 1, VALOR: esperado 500, obtido 597.94']);
    expect(c.cells[2][1]).toEqual({ status: 'diff', expected: '7' });
  });

  it('linha a mais no resultado também reprova', () => {
    expect(compareEvidenceTables({ columns: ['PREST'], rows: [['1']] }, actual).passed).toBe(false);
  });
});

describe('esperado na avaliação da prova', () => {
  const response = formatQueryTable(['STATUS'], [{ STATUS: 'A' }]);

  it('soma às regras de aprovação', () => {
    const v = evaluateBlock({ kind: 'sql', checks: 'linhas = 1', expected: 'STATUS\nB', response, meta: '1 linha(s)' });
    expect(v?.passed).toBe(false);
    expect(v?.results.map((r) => r.ok)).toEqual([true, false]);
  });

  it('sozinho aprova; sem resultado ainda não reprova; fora do SQL é ignorado', () => {
    expect(evaluateBlock({ kind: 'sql', expected: 'STATUS\nA', response })?.passed).toBe(true);
    expect(evaluateBlock({ kind: 'sql', expected: 'STATUS\nA' })).toBeUndefined();
    expect(evaluateBlock({ kind: 'api', expected: 'STATUS\nB', response })).toBeUndefined();
  });

  it('esperado sem linhas ou consulta vazia reprovam com explicação', () => {
    expect(checkExpectedResult('STATUS', response)?.detail).toMatch(/cabeçalho/);
    expect(checkExpectedResult('STATUS\nA', '(nenhuma linha)')).toMatchObject({ ok: false });
  });
});
