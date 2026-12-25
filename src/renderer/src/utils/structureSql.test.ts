import { describe, expect, it } from 'vitest';
import { classifySqlStatement, type SqlDialect } from '../../../shared/sqlStatementUtils';
import { splitSqlStatements } from '../../../shared/sqlSplitUtils';
import type { TableColumnDetail, TableDetails, TableIndexDetail } from '../../../shared/types';
import { parseMysqlDdl, portableMysqlDdl } from './mysqlDdlLines';
import { buildStructureSql, type StructureSqlEntry } from './structureSql';

const col = (name: string, type: string, extra: Partial<TableColumnDetail> = {}): TableColumnDetail => ({ position: 1, name, type, nullable: true, isPrimaryKey: false, ...extra });
const idx = (name: string, columns: string[], extra: Partial<TableIndexDetail> = {}): TableIndexDetail => ({ name, unique: false, primary: false, type: 'NORMAL', columns, ...extra });
const table = (columns: TableColumnDetail[], extra: Partial<TableDetails> = {}): TableDetails => ({ success: true, name: 'T', objectType: 'TABLE', columns, constraints: [], indexes: [], triggers: [], ...extra });
/** Só o corpo: o cabeçalho é igual em todos. */
const body = (entries: StructureSqlEntry[], dialect: SqlDialect = 'oracle') => buildStructureSql({ entries, dialect, sourceName: 'Homologação', targetName: 'Cliente' }).split('\n\n').slice(1).join('\n\n').trim().split('\n');

describe('buildStructureSql no Oracle', () => {
  it('cria a tabela que falta, com chave, padrão e índice', () => {
    const source = table([col('CODIGO', 'NUMBER(6,0)', { nullable: false }), col('DATE', 'DATE', { defaultValue: 'SYSDATE ' }), col('TIPO', 'VARCHAR2(1)', { nullable: false, defaultValue: "'S'" })], {
      constraints: [{ name: 'PK_T', kind: 'PRIMARY KEY', columns: ['CODIGO'] }],
      indexes: [idx('PK_T', ['CODIGO'], { unique: true }), idx('IX_T', ['TIPO', 'DATE DESC'])]
    });
    expect(body([{ table: 'T', source }])).toEqual([
      '-- T (nova)', 'CREATE TABLE T (', '  CODIGO NUMBER(6,0) NOT NULL,', '  "DATE" DATE DEFAULT SYSDATE,', "  TIPO VARCHAR2(1) DEFAULT 'S' NOT NULL,", '  CONSTRAINT PK_T PRIMARY KEY (CODIGO)', ');',
      'CREATE INDEX IX_T ON T (TIPO, "DATE" DESC);'
    ]);
  });

  it('altera só o que mudou e avisa do que pode falhar', () => {
    const source = table([col('A', 'VARCHAR2(5)'), col('B', 'NUMBER(10,2)', { nullable: false }), col('C', 'CHAR(1)', { defaultValue: "'N'", nullable: false }), col('N', 'DATE', { nullable: false })]);
    const target = table([col('A', 'VARCHAR2(10)'), col('B', 'NUMBER(10,2)'), col('C', 'CHAR(1)', { nullable: false }), col('SOBRA', 'DATE')]);
    expect(body([{ table: 'T', source, target }])).toEqual([
      '-- T',
      '-- A diminui de VARCHAR2(10) para VARCHAR2(5): o banco recusa se houver valor maior.', 'ALTER TABLE T MODIFY (A VARCHAR2(5));',
      '-- B passa a ser obrigatória: preencha antes as linhas vazias.', 'ALTER TABLE T MODIFY (B NOT NULL);',
      "ALTER TABLE T MODIFY (C DEFAULT 'N');",
      '-- N é obrigatória e não tem valor padrão: se a tabela já tiver linhas, o banco recusa.', 'ALTER TABLE T ADD (N DATE NOT NULL);',
      '-- Só o destino tem: SOBRA. Nada foi gerado para apagar.'
    ]);
  });

  it('nunca apaga nem recria: chave trocada, índice diferente e por função viram comentário', () => {
    const key = (...columns: string[]) => [{ name: 'SYS_C001', kind: 'PRIMARY KEY' as const, columns }];
    const source = table([col('A', 'DATE')], { constraints: key('A', 'B'), indexes: [idx('I1', ['A']), idx('IF', ['SYS_NC00003$'])] });
    const target = table([col('A', 'DATE')], { constraints: key('A'), indexes: [idx('I1', ['B'])] });
    const lines = body([{ table: 'T', source, target }]);
    expect(lines).toHaveLength(4);
    for (const line of lines) expect(line).toMatch(/^-- /);
    expect(body([{ table: 'T', source: table([], { constraints: key('A') }), target: table([]) }])[1]).toBe('ALTER TABLE T ADD PRIMARY KEY (A);');
  });

  it('nova primeiro, comentário em uma linha só e comando que o Script (F5) separa', () => {
    const entry = (name: string, target?: TableDetails): StructureSqlEntry => ({ table: name, source: table([col('A', 'DATE'), col('ID', 'NUMBER', { defaultValue: '"X"."ISEQ$$_9".nextval' })]), target });
    const sql = buildStructureSql({ entries: [entry('B', table([col('ID', 'NUMBER')])), entry('A')], dialect: 'oracle', sourceName: 'x\nDROP TABLE T;', targetName: 'y' });
    expect(sql.indexOf('-- A (nova)')).toBeLessThan(sql.indexOf('-- B'));
    expect(sql).toContain('-- Leva a estrutura de "x DROP TABLE T;" para "y": 2 comandos.');
    expect(sql).not.toContain('nextval');
    expect(sql.split('\n').filter((l) => /^\s*(DROP|DELETE|TRUNCATE)/i.test(l))).toEqual([]);
    expect(splitSqlStatements(sql).map((s) => classifySqlStatement(s.text))).toEqual(['ddl', 'ddl']);
  });
});

describe('buildStructureSql nos outros bancos', () => {
  it('PostgreSQL: um comando por mudança, com o schema no nome', () => {
    const source = table([col('a', 'numeric(12,2)', { nullable: false, defaultValue: '0' }), col('b', 'text')], { indexes: [idx('ix', ['b'], { definition: 'CREATE INDEX ix ON public."T" USING btree (b)' })] });
    const target = table([col('a', 'integer')]);
    expect(body([{ table: 'public.T', source, target }], 'postgres').filter((l) => !l.startsWith('--'))).toEqual([
      'ALTER TABLE public."T" ALTER COLUMN a TYPE numeric(12,2);', 'ALTER TABLE public."T" ALTER COLUMN a SET DEFAULT 0;', 'ALTER TABLE public."T" ALTER COLUMN a SET NOT NULL;',
      'ALTER TABLE public."T" ADD COLUMN b text;', 'CREATE INDEX ix ON public."T" USING btree (b);'
    ]);
  });

  it('MySQL: usa a definição completa do SHOW CREATE, que o catálogo não traz', () => {
    const sourceDdl = "CREATE TABLE `t` (\n  `id` int NOT NULL AUTO_INCREMENT,\n  `nome` varchar(40) DEFAULT 'a,b' COMMENT 'x',\n  PRIMARY KEY (`id`),\n  UNIQUE KEY `uk` (`nome`(10)),\n  CONSTRAINT `fk` FOREIGN KEY (`id`) REFERENCES `p` (`id`)\n) ENGINE=InnoDB AUTO_INCREMENT=57 DEFAULT CHARSET=utf8mb4";
    const source = table([col('id', 'int', { nullable: false }), col('nome', 'varchar(40)', { defaultValue: 'a,b' })], { indexes: [idx('uk', ['nome'], { unique: true, type: 'BTREE' })] });
    const target = table([col('id', 'int', { nullable: false }), col('nome', 'varchar(20)')]);
    expect(body([{ table: 't', source, target, sourceDdl }], 'mysql')).toEqual(['-- t', "ALTER TABLE t MODIFY COLUMN nome varchar(40) DEFAULT 'a,b' COMMENT 'x';", 'ALTER TABLE t ADD UNIQUE KEY `uk` (`nome`(10));']);
    const created = body([{ table: 't', source, sourceDdl }], 'mysql').join('\n');
    expect(created).toContain('  UNIQUE KEY `uk` (`nome`(10))\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;');
    expect(created).not.toMatch(/FOREIGN KEY|AUTO_INCREMENT=/);
  });

  it('MySQL: lê nome com crase e deixa o DDL sem chave estrangeira como está', () => {
    const ddl = 'CREATE TABLE `a``b` (\n  `c``d` int DEFAULT NULL\n) ENGINE=InnoDB';
    expect([...parseMysqlDdl(ddl).columns]).toEqual([['c`d', 'int DEFAULT NULL']]);
    expect(portableMysqlDdl(`${ddl};`)).toBe(ddl);
  });
});
