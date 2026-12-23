import { describe, expect, it } from 'vitest';
import { changesData, mainTable, normalizeScriptSql, previewSelect } from './testCompleteSql';
import { fillUnknowns, markUnknown, showUnknowns, unknownNames } from './testCompleteUnknown';

describe('normalizeScriptSql', () => {
  it('junta as linhas, tira comentário e ponto e vírgula, e não mexe no que está entre aspas', () => {
    expect(normalizeScriptSql("SELECT A -- só a coluna\n  FROM T\n WHERE B = 'x  -- y;' ;\n")).toBe("SELECT A FROM T WHERE B = 'x  -- y;'");
  });
});

describe('previewSelect', () => {
  it.each([
    ["UPDATE T SET A = 'S', B = NULL WHERE ID = 1 AND C IN (2, 3)", 'SELECT ID, C, A, B FROM T WHERE ID = 1 AND C IN (2, 3)'],
    ["UPDATE T SET A = NVL(B, 0), D = 'x = , where' WHERE A = 1", "SELECT A, D FROM T WHERE A = 1"],
    ['UPDATE T X SET X.A = 1 WHERE X.ID = 2', 'SELECT ID, A FROM T X WHERE X.ID = 2'],
    ['UPDATE T SET A = 1', 'SELECT A FROM T'],
    ['UPDATE T SET A = (SELECT MAX(Z) FROM U WHERE Y = 1) WHERE ID = (SELECT MAX(K) FROM U WHERE W = 2)', 'SELECT ID, A FROM T WHERE ID = (SELECT MAX(K) FROM U WHERE W = 2)'],
    ['DELETE FROM T WHERE ID = 1', 'SELECT * FROM T WHERE ID = 1'],
    ['delete T', 'SELECT * FROM T']
  ])('%s', (sql, expected) => expect(previewSelect(sql)).toBe(expected));

  it('não inventa SELECT para o que não sabe ler', () => {
    for (const sql of ['INSERT INTO T (A) VALUES (1)', 'UPDATE T SET (A, B) = (SELECT 1, 2 FROM U)', 'BEGIN X; END;']) expect(previewSelect(sql)).toBeNull();
  });
});

describe('changesData e mainTable', () => {
  it('só SELECT não altera', () => {
    expect(['SELECT 1 FROM T', 'WITH X AS (SELECT 1 FROM T) SELECT * FROM X', 'UPDATE T SET A = 1', 'COMMIT', ''].map(changesData)).toEqual([false, false, true, true, true]);
  });

  it('acha a tabela principal', () => {
    expect(mainTable('select a from esquema.nota x, item y')).toBe('ESQUEMA.NOTA');
    expect(mainTable('COMMIT')).toBeNull();
  });
});

describe('valores que só existem na hora', () => {
  const sql = `WHERE CAIXA = ${markUnknown('numCaixa')} AND A <B> C AND D = ${markUnknown('NUMCAIXA')}`;

  it('mostra e lista sem confundir com texto do script', () => {
    expect(showUnknowns(sql)).toBe('WHERE CAIXA = <numCaixa> AND A <B> C AND D = <NUMCAIXA>');
    expect(unknownNames(sql)).toEqual(['numcaixa']);
  });

  it('preenche o que foi informado e mantém o resto', () => {
    expect(fillUnknowns(sql, new Map([['numcaixa', '173']]))).toBe('WHERE CAIXA = 173 AND A <B> C AND D = 173');
    expect(fillUnknowns(sql, new Map([['numcaixa', '']]))).toBe(sql);
    expect(fillUnknowns(markUnknown('a'), new Map([['a', '$&']]))).toBe('$&');
  });
});
