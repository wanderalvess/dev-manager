import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { DatabaseService } from '../DatabaseService';

/**
 * Código do banco contra um Oracle REAL (teste/homologação, nunca produção). Usa as mesmas variáveis
 * DM_IT_ORACLE_* de databaseReal.oracle.integration.test.ts.
 *
 * Cria e remove apenas objetos com prefixo DM_VALCODE_ no schema do usuário informado.
 */
const env = process.env;
const enabled = Boolean(env.DM_IT_ORACLE_HOST && env.DM_IT_ORACLE_USER && env.DM_IT_ORACLE_PASSWORD);

const TABLE = 'DM_VALCODE_T';
const PKG = 'DM_VALCODE_PKG';
const CALLER = 'DM_VALCODE_CALLER';
const VIEW = 'DM_VALCODE_VW';
const BROKEN = 'DM_VALCODE_BROKEN';
const WRAPPED = 'DM_VALCODE_WRAPPED';

describe.skipIf(!enabled)('Código do banco contra Oracle real', () => {
  const svc = new DatabaseService();
  const config: DatabaseConnectionConfig = {
    id: 'it-oracle-code',
    name: 'it-oracle-code',
    type: 'oracle',
    host: env.DM_IT_ORACLE_HOST ?? 'localhost',
    port: Number(env.DM_IT_ORACLE_PORT ?? 1521),
    database: env.DM_IT_ORACLE_SERVICE ?? 'FREEPDB1',
    user: env.DM_IT_ORACLE_USER ?? '',
    password: env.DM_IT_ORACLE_PASSWORD,
    oracleMode: 'serviceName'
  };

  const run = async (sql: string) => {
    const result = await svc.executeQuery(config, sql);
    expect(result.error).toBeUndefined();
  };
  const cleanup = async () => {
    await svc.executeQuery(config, `DROP PROCEDURE ${CALLER}`);
    await svc.executeQuery(config, `DROP PROCEDURE ${BROKEN}`);
    await svc.executeQuery(config, `DROP PROCEDURE ${WRAPPED}`);
    await svc.executeQuery(config, `DROP PACKAGE ${PKG}`);
    await svc.executeQuery(config, `DROP VIEW ${VIEW}`);
    await svc.executeQuery(config, `DROP TABLE ${TABLE} PURGE`);
  };
  const search = async (text: string, wholeWord = true) => {
    const result = await svc.searchCode(config, { text, wholeWord });
    expect(result.error).toBeUndefined();
    return result;
  };
  const mine = async () => {
    const result = await svc.listInvalidObjects(config);
    expect(result.error).toBeUndefined();
    return result.objects.filter((o) => o.name.startsWith('DM_VALCODE_'));
  };

  beforeAll(async () => {
    await cleanup();
    await run(`CREATE TABLE ${TABLE} (ID NUMBER PRIMARY KEY, QTY NUMBER)`);
    await run(`CREATE PACKAGE ${PKG} IS\n  FUNCTION TOTAL RETURN NUMBER;\nEND;`);
    await run(`CREATE PACKAGE BODY ${PKG} IS\n  FUNCTION TOTAL RETURN NUMBER IS\n    V NUMBER;\n  BEGIN\n    SELECT SUM(QTY) INTO V FROM ${TABLE.toLowerCase()};\n    RETURN V;\n  END;\nEND;`);
    await run(`CREATE PROCEDURE ${CALLER} IS\n  V NUMBER;\nBEGIN\n  V := ${PKG}.TOTAL; -- 50%_marca\nEND;`);
    // Texto longo de propósito: USER_VIEWS.TEXT é LONG
    await run(`CREATE VIEW ${VIEW} AS\nSELECT ID, ${Array.from({ length: 400 }, (_, i) => `QTY + ${i} AS COLUNA_CALCULADA_${i}`).join(', ')}\n  FROM ${TABLE}`);
    await run(`BEGIN DBMS_DDL.CREATE_WRAPPED('CREATE PROCEDURE ${WRAPPED} IS BEGIN NULL; END;'); END;`);
  }, 60000);

  afterAll(cleanup, 60000);

  it('acha o texto em package e view, com o número da linha', async () => {
    const { objects, wrapped } = await search(TABLE);
    const found = objects.filter((o) => o.name.startsWith('DM_VALCODE_')).map((o) => `${o.type} ${o.name} ${o.lines.map((l) => l.line).join()}`);
    expect(found.sort()).toEqual([`PACKAGE BODY ${PKG} 5`, `VIEW ${VIEW} 2`]);
    expect(wrapped).toBeGreaterThanOrEqual(1);
  }, 60000);

  it('trata % e _ como texto e respeita a palavra inteira', async () => {
    expect((await search('50%_marca')).objects.map((o) => o.name)).toEqual([CALLER]);
    expect((await search('50x_marca')).objects).toEqual([]);
    expect((await search('DM_VALCODE_P')).objects).toEqual([]);
    expect((await search('DM_VALCODE_P', false)).objects.length).toBeGreaterThan(0);
  }, 60000);

  it('lista os inválidos e recompila quando a causa some', async () => {
    await run(`ALTER TABLE ${TABLE} RENAME COLUMN QTY TO QTY2`);
    expect((await mine()).map((o) => `${o.type} ${o.name}`)).toEqual(expect.arrayContaining([`PACKAGE BODY ${PKG}`, `VIEW ${VIEW}`]));

    const still = await svc.recompileObject(config, { type: 'PACKAGE BODY', name: PKG });
    expect(still).toMatchObject({ success: true, valid: false });
    expect(still.errors.some((e) => e.text.includes('ORA-00904'))).toBe(true);
    expect((await mine())[0].errors.length).toBeGreaterThan(0);

    await run(`ALTER TABLE ${TABLE} RENAME COLUMN QTY2 TO QTY`);
    expect(await svc.recompileObject(config, { type: 'PACKAGE BODY', name: PKG })).toMatchObject({ success: true, valid: true, errors: [] });
    expect(await svc.recompileObject(config, { type: 'VIEW', name: VIEW })).toMatchObject({ success: true, valid: true });
    expect((await mine()).filter((o) => o.type !== 'PROCEDURE')).toEqual([]);
  }, 60000);

  it('mostra o erro de um objeto criado com defeito', async () => {
    await svc.executeQuery(config, `CREATE PROCEDURE ${BROKEN} IS\nBEGIN\n  INSERT INTO DM_VALCODE_NAO_EXISTE VALUES (1);\nEND;`);
    const broken = (await mine()).find((o) => o.name === BROKEN);
    expect(broken?.errors.some((e) => e.line === 3 && e.text.includes('ORA-00942'))).toBe(true);
  }, 60000);

  it('não recompila um objeto que não existe', async () => {
    expect((await svc.recompileObject(config, { type: 'PROCEDURE', name: 'DM_VALCODE_SUMIU' })).success).toBe(false);
  }, 60000);
});
