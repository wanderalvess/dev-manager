import { describe, expect, it } from 'vitest';
import type { TableColumnInfo } from '../../../shared/types';
import { extractSqlVariables } from './sqlBinds';
import {
  buildDeleteTemplate,
  buildInsertSql,
  buildInsertTemplate,
  buildSelectSql,
  buildUpdateSql,
  buildUpdateTemplate,
  isDisposableSql,
  rowToUpdateSql,
  rowsToInsertScript
} from './sqlDmlBuilder';
import { literalText, parseDml, valueOf } from './sqlDmlParse';
import type { LiteralContext } from '../../../shared/sqlLiteral';

const oracle: LiteralContext = { dialect: 'oracle', convertIsoDates: true };

const col = (name: string, over: Partial<TableColumnInfo> = {}): TableColumnInfo => ({ name, type: 'VARCHAR2(40)', nullable: true, ...over });

const PARAM_COLUMNS = [
  col('NOME', { isPrimaryKey: true, nullable: false }),
  col('CODFILIAL', { isPrimaryKey: true, nullable: false }),
  col('VALOR')
];

describe('comandos com valores', () => {
  it('INSERT em bloco, uma coluna por linha', () => {
    expect(buildInsertSql('PCPARAMFILIAL', [['NOME', "'X'"], ['CODFILIAL', "'1'"]], 'oracle')).toBe(
      "INSERT INTO PCPARAMFILIAL (\n  NOME,\n  CODFILIAL\n) VALUES (\n  'X',\n  '1'\n);"
    );
  });

  it('coluna com nome reservado ou em caixa mista ganha aspas do banco', () => {
    expect(buildInsertSql('T', [['DATE', '1']], 'oracle', 'line')).toBe('INSERT INTO T ("DATE") VALUES (1);');
    expect(buildInsertSql('public.t', [['nomeCliente', '1']], 'postgres', 'line')).toBe('INSERT INTO public.t ("nomeCliente") VALUES (1);');
    expect(buildInsertSql('t', [['order', '1']], 'mysql', 'line')).toBe('INSERT INTO t (`order`) VALUES (1);');
  });

  it('UPDATE usa a chave no WHERE, com IS NULL para nulo e ROWID sem chave primária', () => {
    expect(buildUpdateSql('T', [['A', '1']], [['B', 'NULL'], ['C', "'x'"]], 'oracle')).toBe("UPDATE T\n   SET A = 1\n WHERE B IS NULL\n   AND C = 'x';");
    expect(buildUpdateSql('T', [['A', '1']], [['__ROWID__', "'AAAB'"]], 'oracle')).toContain("WHERE ROWID = 'AAAB'");
    expect(buildUpdateSql('t', [['a', '1']], [['__ROWID__', "'(0,1)'"]], 'postgres')).toContain("WHERE ctid = '(0,1)'");
  });

  it('nunca gera UPDATE sem chave', () => {
    expect(() => buildUpdateSql('T', [['A', '1']], [], 'oracle')).toThrow();
  });
});

describe('modelos', () => {
  it('cada valor é um parâmetro que o editor sabe perguntar', () => {
    const sql = buildInsertTemplate('PCPARAMFILIAL', PARAM_COLUMNS, 'oracle');
    expect(extractSqlVariables(sql).map((v) => v.name)).toEqual(['NOME', 'CODFILIAL', 'VALOR']);
  });

  it('data no Oracle vem com TO_DATE e palavra reservada não vira bind (ORA-01745)', () => {
    const sql = buildInsertTemplate('T', [col('DTALTER', { type: 'DATE' }), col('LEVEL')], 'oracle');
    expect(sql).toContain("TO_DATE(:DTALTER, 'DD/MM/YYYY')");
    expect(sql).toContain(':P_LEVEL');
  });

  it('tabela larga: INSERT só com chave e obrigatórias, avisando o que ficou de fora', () => {
    const wide = [...PARAM_COLUMNS, ...Array.from({ length: 30 }, (_, i) => col(`C${i}`)), col('OBRIG', { nullable: false })];
    const sql = buildInsertTemplate('T', wide, 'oracle');
    expect(extractSqlVariables(sql).map((v) => v.name)).toEqual(['NOME', 'CODFILIAL', 'OBRIG']);
    expect(sql).toMatch(/^-- 31 coluna/);
  });

  it('UPDATE e DELETE filtram pela chave primária inteira', () => {
    expect(buildUpdateTemplate('T', PARAM_COLUMNS, 'oracle')).toBe('UPDATE T\n   SET VALOR = :VALOR\n WHERE NOME = :NOME\n   AND CODFILIAL = :CODFILIAL;');
    expect(buildDeleteTemplate('T', PARAM_COLUMNS, 'oracle')).toBe('DELETE FROM T\n WHERE NOME = :NOME\n   AND CODFILIAL = :CODFILIAL;');
  });
});

describe('a partir da linha do resultado', () => {
  const types = { NOME: 'VARCHAR2(34)', CODFILIAL: 'VARCHAR2(2)', VALOR: 'NUMBER', FOTO: 'BLOB' };
  const row = { NOME: "D'AVILA", CODFILIAL: '01', VALOR: 10.5, FOTO: '[BLOB 12 bytes]' };

  it('INSERT da linha deixa o binário de fora: a grade só tem o tamanho dele', () => {
    expect(rowsToInsertScript('T', [row, { ...row, VALOR: null }], ['NOME', 'CODFILIAL', 'VALOR', 'FOTO'], types, oracle)).toBe(
      "INSERT INTO T (NOME, CODFILIAL, VALOR) VALUES ('D''AVILA', '01', 10.5);\n" +
        "INSERT INTO T (NOME, CODFILIAL, VALOR) VALUES ('D''AVILA', '01', NULL);"
    );
  });

  it('UPDATE da linha não repete a chave no SET', () => {
    expect(rowToUpdateSql('T', row, ['NOME', 'CODFILIAL', 'VALOR'], ['NOME', 'CODFILIAL'], types, oracle)).toBe(
      "UPDATE T\n   SET VALOR = 10.5\n WHERE NOME = 'D''AVILA'\n   AND CODFILIAL = '01';"
    );
  });
});

describe('isDisposableSql', () => {
  it('só o que a tela gerou pode ser substituído', () => {
    expect(isDisposableSql('')).toBe(true);
    expect(isDisposableSql('SELECT 1 FROM DUAL')).toBe(true);
    expect(isDisposableSql(buildSelectSql('PCPARAMFILIAL', 'oracle'))).toBe(true);
    expect(isDisposableSql(buildSelectSql('public.Clientes', 'postgres'))).toBe(true);
    expect(isDisposableSql("SELECT * FROM PCPEDC WHERE CODCLI = 1")).toBe(false);
    expect(isDisposableSql("INSERT INTO T VALUES (1)")).toBe(false);
  });
});

describe('parseDml', () => {
  it('lê o INSERT com aspas nas colunas e quebra de linha, como o do usuário', () => {
    const dml = parseDml(`INSERT INTO PCPARAMFILIAL (\n  "NOME",\n  "CODFILIAL",\n  "VALOR"\n) VALUES (\n  'ACEITA, (X)',\n  '1',\n  NVL('S', 'N')\n);`, 'oracle');
    expect(dml).toEqual({ verb: 'INSERT', table: 'PCPARAMFILIAL', values: { NOME: "'ACEITA, (X)'", CODFILIAL: "'1'", VALOR: "NVL('S', 'N')" } });
  });

  it('INSERT sem lista de colunas ou com SELECT devolve só a tabela', () => {
    expect(parseDml("INSERT INTO A.B VALUES ('1')", 'oracle')).toEqual({ verb: 'INSERT', table: 'A.B', values: {} });
    expect(parseDml('INSERT INTO T (A) SELECT 1 FROM DUAL', 'oracle')?.values).toEqual({});
  });

  it('UPDATE: separa os valores e para no WHERE', () => {
    const dml = parseDml("-- ajuste\nUPDATE T SET A = 'x WHERE y', B = (SELECT MAX(Z) FROM W WHERE K = 1)\nWHERE C = 3", 'oracle');
    expect(dml).toEqual({ verb: 'UPDATE', table: 'T', values: { A: "'x WHERE y'", B: '(SELECT MAX(Z) FROM W WHERE K = 1)' } });
  });

  it('nome sem aspas vira o que o banco guarda', () => {
    expect(parseDml('insert into pcparamfilial (nome) values (1)', 'oracle')).toMatchObject({ table: 'PCPARAMFILIAL', values: { NOME: '1' } });
    expect(parseDml('INSERT INTO "Clientes" ("Nome") VALUES (1)', 'postgres')).toMatchObject({ table: 'Clientes', values: { Nome: '1' } });
  });

  it('SELECT não é DML', () => {
    expect(parseDml('SELECT 1 FROM DUAL', 'oracle')).toBeNull();
  });

  it('valueOf ignora caixa e literalText tira as aspas', () => {
    expect(valueOf({ nome: "'It''s'" }, 'NOME')).toBe("'It''s'");
    expect(literalText("'It''s'")).toBe("It's");
    expect(literalText('NULL')).toBeUndefined();
    expect(literalText('10')).toBe('10');
    expect(literalText("NVL('S', 'N')")).toBeUndefined();
    expect(literalText(':NOME')).toBeUndefined();
  });
});
