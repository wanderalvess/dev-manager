import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DbImportBatch } from '../../../shared/databaseImportTypes';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { DatabaseService } from '../DatabaseService';

/**
 * Importação contra um Oracle REAL (teste/homologação, nunca produção). Usa as mesmas variáveis DM_IT_ORACLE_* de
 * databaseReal.oracle.integration.test.ts. Cria e remove só a tabela DM_VALIMP_T no schema do usuário informado.
 */
const env = process.env;
const enabled = Boolean(env.DM_IT_ORACLE_HOST && env.DM_IT_ORACLE_USER && env.DM_IT_ORACLE_PASSWORD);
const TABLE = 'DM_VALIMP_T';

describe.skipIf(!enabled)('Importação contra Oracle real', () => {
  const svc = new DatabaseService();
  const config: DatabaseConnectionConfig = {
    id: 'it-oracle-import',
    name: 'it-oracle-import',
    type: 'oracle',
    host: env.DM_IT_ORACLE_HOST ?? 'localhost',
    port: Number(env.DM_IT_ORACLE_PORT ?? 1521),
    database: env.DM_IT_ORACLE_SERVICE ?? 'FREEPDB1',
    user: env.DM_IT_ORACLE_USER ?? '',
    password: env.DM_IT_ORACLE_PASSWORD,
    oracleMode: 'serviceName'
  };
  const columns: DbImportBatch['columns'] = [
    { name: 'ID', type: 'NUMBER' },
    { name: 'PRECO', type: 'NUMBER(12,4)' },
    { name: 'NOME', type: 'VARCHAR2(20)' },
    { name: 'DT', type: 'DATE' },
    { name: 'TS', type: 'TIMESTAMP(3)' },
    { name: 'OBS', type: 'CLOB' },
    { name: 'CRIADO', type: 'DATE', expression: 'TRUNC(SYSDATE)' }
  ];
  const row = (id: number | string, nome: string | null = 'x'): Array<string | null> => [String(id), '1', nome, null, null, null];
  const query = async (sql: string) => {
    const result = await svc.executeQuery(config, sql);
    expect(result.error).toBeUndefined();
    return result.rows;
  };
  const total = async () => Number((await query(`SELECT COUNT(*) AS N FROM ${TABLE}`))[0].N);
  const withSession = async <T,>(fn: (id: string) => Promise<T>): Promise<T> => {
    const { sessionId } = await svc.openSession(config, false);
    try {
      return await fn(sessionId);
    } finally {
      await svc.closeSession(sessionId);
    }
  };

  beforeAll(async () => {
    await svc.executeQuery(config, `DROP TABLE ${TABLE} PURGE`);
    await query(`CREATE TABLE ${TABLE} (ID NUMBER PRIMARY KEY, PRECO NUMBER(12,4), NOME VARCHAR2(20) NOT NULL, DT DATE, TS TIMESTAMP(3), OBS CLOB, CRIADO DATE)`);
  }, 60000);
  afterAll(async () => void (await svc.executeQuery(config, `DROP TABLE ${TABLE} PURGE`)), 60000);

  it('grava cada tipo sem perder nada, com o idioma da sessão em português', async () => {
    const long = 'ç'.repeat(5000);
    await withSession(async (id) => {
      await svc.executeInSession(id, `ALTER SESSION SET NLS_NUMERIC_CHARACTERS = ',.' NLS_DATE_FORMAT = 'DD/MM/RR'`);
      const rows = [
        ['1', '1234.5678', "=1+1'; --", '2026-12-24 10:30:15', '2026-12-24 10:30:15.123', long],
        ['12345678901234567890123456789', '-0.0001', 'São João', '1900-01-01 00:00:00', '2026-12-24 00:00:00', null]
      ];
      expect(await svc.insertRowsInSession(id, { table: TABLE, columns, rows })).toEqual({ success: true, inserted: 2, rowErrors: [] });
      await svc.commitSession(id);
    });
    const rows = await query(
      `SELECT TO_CHAR(ID) AS ID, TO_CHAR(PRECO, 'FM9990D0000', 'NLS_NUMERIC_CHARACTERS=''.,''') AS PRECO, NOME, TO_CHAR(DT, 'YYYY-MM-DD HH24:MI:SS') AS DT,
              TO_CHAR(TS, 'YYYY-MM-DD HH24:MI:SS.FF3') AS TS, DBMS_LOB.GETLENGTH(OBS) AS TAMANHO, CASE WHEN CRIADO = TRUNC(SYSDATE) THEN 1 ELSE 0 END AS HOJE
         FROM ${TABLE} ORDER BY ${TABLE}.ID`
    );
    expect(rows).toEqual([
      { ID: '1', PRECO: '1234.5678', NOME: "=1+1'; --", DT: '2026-12-24 10:30:15', TS: '2026-12-24 10:30:15.123', TAMANHO: 5000, HOJE: 1 },
      { ID: '12345678901234567890123456789', PRECO: '-0.0001', NOME: 'São João', DT: '1900-01-01 00:00:00', TS: '2026-12-24 00:00:00.000', TAMANHO: null, HOJE: 1 }
    ]);
  }, 60000);

  it('aponta as linhas recusadas, e desfazer não deixa nenhuma', async () => {
    const before = await total();
    await withSession(async (id) => {
      const rows = Array.from({ length: 1000 }, (_, i) => row(i + 100));
      rows[13] = row(100);
      rows[700] = row(9000, null);
      rows[701] = row(9001, 'ç'.repeat(15));
      const result = await svc.insertRowsInSession(id, { table: TABLE, columns, rows });
      expect(result.inserted).toBe(997);
      expect(result.rowErrors.map((e) => `${e.index} ${e.message.slice(0, 9)}`)).toEqual(['13 ORA-00001', '700 ORA-01400', '701 ORA-12899']);
      await svc.rollbackSession(id);
    });
    expect(await total()).toBe(before);
  }, 60000);

  // O driver em JavaScript puro não interrompe a espera: a tela desiste e fecha a sessão, e nada pode ficar gravado
  it('fechar a sessão com um lote esperando uma trava não grava nada', async () => {
    const before = await total();
    const insert = (id: string, ...ids: number[]) => svc.insertRowsInSession(id, { table: TABLE, columns, rows: ids.map((n) => row(n)) });
    const { sessionId: waiting } = await svc.openSession(config, false);
    let pending: Promise<unknown> = Promise.resolve();
    let closing: Promise<void> = Promise.resolve();
    await withSession(async (holder) => {
      await insert(holder, 5000);
      expect((await insert(waiting, 5001)).success).toBe(true);
      pending = insert(waiting, 5000, 5002);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await svc.cancelSession(waiting);
      closing = svc.closeSession(waiting);
    });
    await Promise.all([pending, closing]);
    expect(await total()).toBe(before);
  }, 60000);

  it('tabela que não existe é falha do lote', async () => {
    const result = await withSession((id) => svc.insertRowsInSession(id, { table: 'DM_VALIMP_NAO_EXISTE', columns, rows: [row(1)] }));
    expect(result).toMatchObject({ success: false, rowErrors: [] });
    expect(result.error).toContain('ORA-00942');
  }, 60000);
});
