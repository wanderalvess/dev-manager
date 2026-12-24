import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { DatabaseService } from '../DatabaseService';

/**
 * Busca no código contra PostgreSQL e MySQL REAIS (teste/homologação, nunca produção). Usa as mesmas variáveis DM_IT_PG_*
 * e DM_IT_MYSQL_* dos roteiros databaseReal.*. Cria e remove só objetos com prefixo dm_valcode_.
 */
const env = process.env;

const targets = [
  {
    config: {
      id: 'it-pg-code', name: 'it-pg-code', type: 'postgres', host: env.DM_IT_PG_HOST ?? '', port: Number(env.DM_IT_PG_PORT ?? 5432),
      database: env.DM_IT_PG_DATABASE ?? 'postgres', user: env.DM_IT_PG_USER ?? '', password: env.DM_IT_PG_PASSWORD
    } as DatabaseConnectionConfig,
    setup: [
      'CREATE TABLE dm_valcode_t (id integer PRIMARY KEY, nome varchar(20))',
      `CREATE FUNCTION dm_valcode_fn() RETURNS integer AS $$\nBEGIN\n  -- le a DM_VALCODE_T, 100% C:\\temp\n  RETURN (SELECT COUNT(*) FROM dm_valcode_t);\nEND;\n$$ LANGUAGE plpgsql`,
      'CREATE VIEW dm_valcode_v AS SELECT id FROM dm_valcode_t',
      'CREATE MATERIALIZED VIEW dm_valcode_mv AS SELECT nome FROM dm_valcode_t'
    ],
    drop: ['DROP MATERIALIZED VIEW IF EXISTS dm_valcode_mv', 'DROP VIEW IF EXISTS dm_valcode_v', 'DROP FUNCTION IF EXISTS dm_valcode_fn()', 'DROP TABLE IF EXISTS dm_valcode_t'],
    found: ['FUNCTION public.dm_valcode_fn', 'MATERIALIZED VIEW public.dm_valcode_mv', 'VIEW public.dm_valcode_v'],
    code: { type: 'FUNCTION', name: 'public.dm_valcode_fn', lines: [3, 4] }
  },
  {
    config: {
      id: 'it-mysql-code', name: 'it-mysql-code', type: 'mysql', host: env.DM_IT_MYSQL_HOST ?? '', port: Number(env.DM_IT_MYSQL_PORT ?? 3306),
      database: env.DM_IT_MYSQL_DATABASE ?? 'test', user: env.DM_IT_MYSQL_USER ?? '', password: env.DM_IT_MYSQL_PASSWORD, ssl: env.DM_IT_MYSQL_SSL === '1'
    } as DatabaseConnectionConfig,
    setup: [
      'CREATE TABLE dm_valcode_t (id INT PRIMARY KEY, nome VARCHAR(20))',
      'CREATE PROCEDURE dm_valcode_pr()\nBEGIN\n  -- le a DM_VALCODE_T, 100% C:\\temp\n  SELECT COUNT(*) FROM dm_valcode_t;\nEND',
      'CREATE TRIGGER dm_valcode_tg BEFORE INSERT ON dm_valcode_t FOR EACH ROW SET NEW.nome = UPPER(NEW.nome)',
      'CREATE VIEW dm_valcode_v AS SELECT id FROM dm_valcode_t'
    ],
    drop: ['DROP VIEW IF EXISTS dm_valcode_v', 'DROP PROCEDURE IF EXISTS dm_valcode_pr', 'DROP TABLE IF EXISTS dm_valcode_t'],
    found: ['PROCEDURE dm_valcode_pr', 'VIEW dm_valcode_v'],
    code: { type: 'PROCEDURE', name: 'dm_valcode_pr', lines: [2, 3] }
  }
];

describe.each(targets)('Busca no código contra $config.type real', ({ config, setup, drop, found, code }) => {
  const enabled = Boolean(config.host && config.user && config.password);
  const svc = new DatabaseService();
  const search = async (text: string, wholeWord = false) => {
    const result = await svc.searchCode(config, { text, wholeWord });
    expect(result.error).toBeUndefined();
    return result.objects;
  };
  const names = (objects: Array<{ type: string; name: string }>) => objects.map((o) => `${o.type} ${o.name}`).sort();
  const cleanup = async () => {
    for (const sql of drop) expect((await svc.executeQuery(config, sql)).error).toBeUndefined();
  };

  beforeAll(async () => {
    if (!enabled) return;
    await cleanup();
    for (const sql of setup) expect((await svc.executeQuery(config, sql)).error).toBeUndefined();
  }, 60000);
  afterAll(async () => {
    if (enabled) await cleanup();
  }, 60000);

  it.skipIf(!enabled)('acha a tabela em cada tipo de objeto, sem ligar para maiúsculas, com a linha', async () => {
    const objects = await search('DM_VALCODE_T');
    expect(names(objects)).toEqual(found);
    expect(objects.find((o) => o.name === code.name && o.type === code.type)?.lines.map((l) => l.line)).toEqual(code.lines);
  }, 60000);

  it.skipIf(!enabled)('palavra inteira, % e barra invertida valem como texto', async () => {
    expect(names(await search('dm_valcode', true))).toEqual([]);
    expect(names(await search('100% C:\\temp'))).toEqual([`${code.type} ${code.name}`]);
    expect(names(await search('dm%t'))).toEqual([]);
    expect(names(await search("d'agua"))).toEqual([]);
  }, 60000);
});
