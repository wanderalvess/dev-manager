import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { isoToLocalText } from '../../../shared/sqlLiteral';
import { DatabaseService } from '../DatabaseService';

/**
 * Datas gravadas pela grade, contra bancos REAIS (teste, nunca produção). Cada banco só roda com as suas variáveis:
 * DM_IT_PG_*, DM_IT_MYSQL_* (com DM_IT_MYSQL_SSL=1 no MySQL 8) e DM_IT_ORACLE_*.
 *
 * Confere a hora pelo texto que o próprio banco devolve: ler de volta pelo driver esconderia um erro de fuso feito nos
 * dois sentidos. Cria e remove só a tabela dm_validation_dt.
 */
const env = process.env;
const T = 'dm_validation_dt';

interface Target {
  type: DatabaseConnectionConfig['type'];
  prefix: string;
  port: number;
  database?: string;
  create: string;
  /** Expressão que mostra a coluna como texto, sem passar pelo driver. */
  text: (column: string) => string;
}

const TARGETS: Target[] = [
  {
    type: 'postgres',
    prefix: 'DM_IT_PG',
    port: 5432,
    database: env.DM_IT_PG_DATABASE,
    create: `CREATE TABLE ${T} (id integer, dia date, criado timestamp, instante timestamptz, obs varchar(40))`,
    text: (c) => `to_char(${c}, 'YYYY-MM-DD HH24:MI:SS')`
  },
  {
    type: 'mysql',
    prefix: 'DM_IT_MYSQL',
    port: 3306,
    database: env.DM_IT_MYSQL_DATABASE,
    create: `CREATE TABLE ${T} (id integer, dia date, criado datetime(3), obs varchar(40))`,
    text: (c) => `date_format(${c}, '%Y-%m-%d %H:%i:%s')`
  },
  {
    type: 'oracle',
    prefix: 'DM_IT_ORACLE',
    port: 1521,
    database: env.DM_IT_ORACLE_SERVICE,
    create: `CREATE TABLE ${T} (id NUMBER, dia DATE, criado TIMESTAMP(3), obs VARCHAR2(40))`,
    text: (c) => `TO_CHAR(${c}, 'YYYY-MM-DD HH24:MI:SS')`
  }
];

for (const target of TARGETS) {
  const get = (name: string) => env[`${target.prefix}_${name}`];
  const enabled = Boolean(get('HOST') && get('USER') && get('PASSWORD'));

  // Num Oracle recém-aberto, a primeira gravação passa dos 5 s padrão
  describe.skipIf(!enabled)(`datas gravadas pela grade: ${target.type}`, { timeout: 60_000 }, () => {
    const svc = new DatabaseService();
    const config: DatabaseConnectionConfig = {
      id: `it-${target.type}`,
      name: `it-${target.type}`,
      type: target.type,
      host: get('HOST') ?? 'localhost',
      port: Number(get('PORT') ?? target.port),
      database: target.database ?? '',
      user: get('USER') ?? '',
      password: get('PASSWORD'),
      ssl: get('SSL') === '1',
      ...(target.type === 'oracle' ? { oracleMode: 'serviceName' as const } : {})
    };
    const table = target.type === 'oracle' ? T.toUpperCase() : T;
    const col = (name: string) => (target.type === 'oracle' ? name.toUpperCase() : name);
    const row = (values: Record<string, unknown>) => Object.fromEntries(Object.entries(values).map(([k, v]) => [col(k), v]));
    const run = async (sql: string) => {
      const res = await svc.executeQuery(config, sql, 50);
      expect(res.error).toBeUndefined();
      return res.rows;
    };
    const stored = async (id: number, column: string) =>
      Object.values((await run(`SELECT ${target.text(column)} AS v FROM ${table} WHERE id = ${id}`))[0] ?? {})[0];
    const done = (res: { error?: string; affectedRows?: number }) => {
      expect(res.error).toBeUndefined();
      expect(res.affectedRows).toBe(1);
    };

    beforeAll(async () => {
      await svc.executeQuery(config, `DROP TABLE ${table}`, 1);
      await run(target.create);
    }, 60_000);
    afterAll(async () => {
      await svc.executeQuery(config, `DROP TABLE ${table}`, 1);
    }, 60_000);

    it('INSERT grava a hora digitada, e o texto parecido com data continua texto', async () => {
      done(await svc.insertRow(config, table, row({ id: 1, dia: '2026-12-25 00:00:00', criado: '2026-12-25 14:30:15', obs: '2026-12-25' })));
      expect(await stored(1, 'dia')).toBe('2026-12-25 00:00:00');
      expect(await stored(1, 'criado')).toBe('2026-12-25 14:30:15');
      const [saved] = await run(`SELECT obs FROM ${table} WHERE id = 1`);
      expect(Object.values(saved)[0]).toBe('2026-12-25');
    });

    it('UPDATE grava a hora digitada, também à noite, quando em UTC já é o dia seguinte', async () => {
      done(await svc.updateRow(config, table, row({ criado: '2026-12-31 23:59:58', dia: '2026-12-31 00:00:00' }), row({ id: 1 })));
      expect(await stored(1, 'criado')).toBe('2026-12-31 23:59:58');
      expect(await stored(1, 'dia')).toBe('2026-12-31 00:00:00');
    });

    it('o valor lido pela grade, regravado sem mudança, continua o mesmo', async () => {
      const [read] = await run(`SELECT criado FROM ${table} WHERE id = 1`);
      const iso = Object.values(read)[0] as string;
      expect(isoToLocalText(iso)).toContain('2026-12-31 23:59:58');
      done(await svc.updateRow(config, table, row({ criado: iso }), row({ id: 1 })));
      expect(await stored(1, 'criado')).toBe('2026-12-31 23:59:58');
    });

    it.skipIf(target.type !== 'postgres')('coluna com fuso guarda o instante exato', async () => {
      done(await svc.updateRow(config, table, { instante: '2026-12-25 14:30:00' }, { id: 1 }));
      const [saved] = await run(`SELECT extract(epoch FROM instante)::bigint::text AS v FROM ${table} WHERE id = 1`);
      expect(Number(saved.v) * 1000).toBe(new Date(2026, 11, 25, 14, 30).getTime());
    });

    it('acha a linha pela data quando ela faz parte da chave', async () => {
      const [read] = await run(`SELECT criado, dia FROM ${table} WHERE id = 1`);
      done(await svc.deleteRow(config, table, read));
      expect(await run(`SELECT id FROM ${table}`)).toHaveLength(0);
    });
  });
}
