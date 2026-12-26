import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { buildStructureSql } from '../../../renderer/src/utils/structureSql';
import { diffStructure, structureItems } from '../../../renderer/src/utils/structureDiff';
import { splitSqlStatements } from '../../../shared/sqlSplitUtils';
import { DatabaseService } from '../DatabaseService';

/**
 * Comparação de estrutura contra PostgreSQL e MySQL REAIS (teste/homologação, nunca produção), com as variáveis DM_IT_PG_* e
 * DM_IT_MYSQL_* dos roteiros databaseReal.*. O usuário precisa poder criar banco: cria e remove dm_valstruct_a e dm_valstruct_b.
 * Confere que o resumo calculado no banco e o detalhe da tela concordam, e que o SQL gerado iguala os dois lados.
 */
const env = process.env;
const DBS = ['dm_valstruct_a', 'dm_valstruct_b'] as const;

const targets = [
  {
    base: {
      id: 'it-pg-struct', name: 'it-pg-struct', type: 'postgres', host: env.DM_IT_PG_HOST ?? '', port: Number(env.DM_IT_PG_PORT ?? 5432),
      database: env.DM_IT_PG_DATABASE ?? 'postgres', user: env.DM_IT_PG_USER ?? '', password: env.DM_IT_PG_PASSWORD
    } as DatabaseConnectionConfig,
    prefix: 'public.',
    both: ['CREATE TABLE igual (id integer PRIMARY KEY, nome varchar(20) DEFAULT \'x\')', 'CREATE TABLE "Mista" ("Id" integer, valor numeric(10,2))'],
    a: [
      'CREATE INDEX ix_igual_a ON igual (lower(nome))',
      'CREATE TABLE muda (id integer PRIMARY KEY, nome varchar(40) NOT NULL DEFAULT \'a,b\', obs text, quando timestamp DEFAULT now())', 'CREATE INDEX ix_muda ON muda (nome, id DESC)',
      'CREATE TABLE nova (cod varchar(5), seq integer, PRIMARY KEY (cod, seq))', 'CREATE UNIQUE INDEX uk_nova ON nova (seq) WHERE seq > 0'
    ],
    b: ['CREATE INDEX outro_nome ON igual (lower(nome))', 'CREATE TABLE muda (id integer PRIMARY KEY, nome varchar(20), sobra integer)', 'CREATE TABLE velha (id integer)']
  },
  {
    base: {
      id: 'it-mysql-struct', name: 'it-mysql-struct', type: 'mysql', host: env.DM_IT_MYSQL_HOST ?? '', port: Number(env.DM_IT_MYSQL_PORT ?? 3306),
      database: env.DM_IT_MYSQL_DATABASE ?? 'test', user: env.DM_IT_MYSQL_USER ?? '', password: env.DM_IT_MYSQL_PASSWORD, ssl: env.DM_IT_MYSQL_SSL === '1'
    } as DatabaseConnectionConfig,
    prefix: '',
    both: ["CREATE TABLE igual (id INT PRIMARY KEY AUTO_INCREMENT, nome VARCHAR(20) DEFAULT 'x')", 'CREATE TABLE `Mista` (`Id` INT, valor DECIMAL(10,2))'],
    a: [
      'CREATE INDEX ix_igual_a ON igual (nome)',
      "CREATE TABLE muda (id INT PRIMARY KEY, nome VARCHAR(40) NOT NULL DEFAULT 'a,b' COMMENT 'nome', obs TEXT, quando TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP)", 'CREATE INDEX ix_muda ON muda (nome(10), id)',
      'CREATE TABLE nova (cod VARCHAR(5), seq INT, PRIMARY KEY (cod, seq), UNIQUE KEY uk_nova (seq))'
    ],
    b: ['CREATE INDEX outro_nome ON igual (nome)', 'CREATE TABLE muda (id INT PRIMARY KEY, nome VARCHAR(20), sobra INT)', 'CREATE TABLE velha (id INT)']
  }
];

describe.each(targets)('Comparação de estrutura contra $base.type real', ({ base, prefix, both, a, b }) => {
  const enabled = Boolean(base.host && base.user && base.password);
  const svc = new DatabaseService();
  const [source, target] = DBS.map((database) => ({ ...base, id: `${base.id}-${database}`, name: database, database }));
  const ok = async (config: DatabaseConnectionConfig, sql: string) => expect((await svc.executeQuery(config, sql)).error, sql).toBeUndefined();
  const drop = async () => {
    for (const name of DBS) await ok(base, `DROP DATABASE IF EXISTS ${name}${base.type === 'postgres' ? ' WITH (FORCE)' : ''}`);
  };

  beforeAll(async () => {
    if (!enabled) return;
    await drop();
    for (const name of DBS) await ok(base, `CREATE DATABASE ${name}`);
    for (const sql of [...both, ...a]) await ok(source, sql);
    for (const sql of [...both, ...b]) await ok(target, sql);
  }, 90000);
  afterAll(async () => {
    if (enabled) await drop();
  }, 60000);

  it.skipIf(!enabled)('o resumo e o detalhe concordam, e o SQL gerado iguala os dois lados', async () => {
    const r = await svc.compareStructure({ source, target });
    expect(r).toMatchObject({ success: true, equal: 2, onlySource: [`${prefix}nova`], onlyTarget: [`${prefix}velha`], skipped: [] });
    expect(r.different).toEqual([{ table: `${prefix}muda`, parts: ['columns', 'indexes'] }]);

    const items = async (table: string) => structureItems(diffStructure(await svc.getTableDetails(source, table), await svc.getTableDetails(target, table), base.type));
    expect(await items(`${prefix}igual`)).toEqual([]);
    expect((await items(`${prefix}muda`)).map((i) => i.name)).toEqual(['nome', 'obs', 'quando', 'sobra', 'ix_muda']);

    const entries = await Promise.all(
      [`${prefix}muda`, `${prefix}nova`].map(async (table) => ({
        table,
        source: await svc.getTableDetails(source, table),
        target: table.endsWith('nova') ? undefined : await svc.getTableDetails(target, table),
        sourceDdl: base.type === 'mysql' ? (await svc.getObjectDdl(source, 'TABLE', table)).ddl : undefined
      }))
    );
    const sql = buildStructureSql({ entries, dialect: base.type, sourceName: 'a', targetName: 'b' });
    for (const statement of splitSqlStatements(sql)) await ok(target, statement.text);

    const after = await svc.compareStructure({ source, target });
    // A coluna que só o destino tem continua lá: o SQL nunca apaga
    expect(after).toMatchObject({ onlySource: [], different: [{ table: `${prefix}muda`, parts: ['columns'] }] });
    expect((await items(`${prefix}muda`)).map((i) => i.name)).toEqual(['sobra']);
  }, 90000);
});
