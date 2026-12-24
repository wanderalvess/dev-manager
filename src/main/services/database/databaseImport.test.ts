import { describe, expect, it, vi } from 'vitest';
import type { DbImportBatch } from '../../../shared/databaseImportTypes';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import type { DatabaseContext } from './databaseContext';
import { importAuditSql, insertBatch, multiRowInsertSql, oracleInsertSql } from './databaseImport';
import { DatabaseSessionManager } from './databaseSessions';

const BATCH: DbImportBatch = {
  table: 'PCTESTE',
  columns: [
    { name: 'COD', type: 'NUMBER(6)' },
    { name: 'NOME', type: 'VARCHAR2(40)' },
    { name: 'DTCAD', type: 'DATE', expression: 'SYSDATE' },
    { name: 'DTVENC', type: 'DATE' }
  ],
  rows: [
    ['1', "D'água", '2026-12-24 00:00:00'],
    ['2.5', null, null]
  ]
};
const failure = (code: string) => Object.assign(new Error(code), { code });

describe('SQL do lote', () => {
  it('Oracle: bind convertido sem depender do idioma da sessão, e a expressão fora dos binds', () => {
    const sql = oracleInsertSql(BATCH);
    expect(sql).toContain('INSERT INTO PCTESTE (COD, NOME, DTCAD, DTVENC) VALUES (TO_NUMBER(:1, ');
    expect(sql).toContain("'NLS_NUMERIC_CHARACTERS=''.,'''), :2, SYSDATE, TO_DATE(:3, 'YYYY-MM-DD HH24:MI:SS'))");
  });
  it('PostgreSQL e MySQL: várias linhas, com escape', () => {
    const sql = multiRowInsertSql({ ...BATCH, table: 'public.Itens' }, BATCH.rows, 'postgres');
    expect(sql).toBe(
      `INSERT INTO public."Itens" ("COD", "NOME", "DTCAD", "DTVENC") VALUES (1, 'D''água', SYSDATE, '2026-12-24'),\n(2.5, NULL, SYSDATE, NULL)`
    );
    expect(multiRowInsertSql({ ...BATCH, columns: [BATCH.columns[1]] }, [["\\'; DROP TABLE X; --"]], 'mysql')).toContain("('\\\\''; DROP TABLE X; --')");
  });
  it('a auditoria não leva os valores', () => {
    expect(importAuditSql(BATCH, 'oracle')).toBe('INSERT INTO PCTESTE (COD, NOME, DTCAD, DTVENC) -- importação: 2 linha(s)');
  });
});

describe('insertBatch', () => {
  it('Oracle: devolve a posição de cada linha recusada', async () => {
    const conn = { executeMany: vi.fn().mockResolvedValue({ batchErrors: [{ offset: 1, message: 'ORA-00001' }] }) };
    const result = await insertBatch('oracle', { conn, oracledb: { STRING: 2001 } }, BATCH);
    expect(result).toEqual({ success: false, inserted: 1, rowErrors: [{ index: 1, message: 'ORA-00001' }] });
    const options = conn.executeMany.mock.calls[0][2];
    expect(options).toMatchObject({ autoCommit: false, batchErrors: true });
    // "D'água" tem 6 letras e 7 bytes: o tamanho do bind é em bytes
    expect(options.bindDefs.map((b: any) => b.maxSize)).toEqual([3, 7, 19]);
  });

  it('PostgreSQL: lote recusado é refeito linha a linha, cada uma no seu savepoint', async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.startsWith('INSERT') && sql.includes('2.5')) throw failure('23505');
    });
    const result = await insertBatch('postgres', { query }, BATCH);
    expect(result).toEqual({ success: false, inserted: 1, rowErrors: [{ index: 1, message: '23505' }] });
    expect(query.mock.calls.filter(([sql]) => sql.startsWith('ROLLBACK TO'))).toHaveLength(2);
  });

  it('erro que não é da linha não é repetido uma a uma', async () => {
    for (const [type, err] of [['postgres', failure('57014')], ['mysql', Object.assign(new Error('lock'), { errno: 1205, sqlState: 'HY000' })]] as const) {
      const query = vi.fn(async (sql: string) => {
        if (sql.startsWith('INSERT')) throw err;
      });
      await expect(insertBatch(type, { query }, BATCH)).rejects.toBe(err);
      expect(query.mock.calls.filter(([sql]) => sql.startsWith('INSERT'))).toHaveLength(1);
    }
  });
});

describe('insertRows na sessão', () => {
  const open = async (extra: Partial<DatabaseConnectionConfig> = {}, autoCommit = false) => {
    const client = {
      query: vi.fn(async (sql: string) => (/pg_backend_pid/.test(sql) ? { rows: [{ pid: 1 }], fields: [] } : { rows: [], fields: [], rowCount: 1 })),
      end: vi.fn().mockResolvedValue(undefined)
    };
    const ctx = {
      resolveConnectionConfig: (c: DatabaseConnectionConfig) => c,
      getPgClient: vi.fn().mockResolvedValue(client),
      formatErrorMessage: vi.fn(async (e: any) => e.message)
    } as unknown as DatabaseContext;
    const manager = new DatabaseSessionManager(ctx);
    const config = { id: 'c', name: 'c', type: 'postgres', host: 'h', port: 1, database: 'd', user: 'u', password: 'p', ...extra } as DatabaseConnectionConfig;
    const { sessionId } = await manager.open(config, autoCommit);
    return { manager, sessionId, client, sent: () => client.query.mock.calls.map(([sql]) => sql) };
  };

  it('abre a transação uma vez e deixa a confirmação para quem chamou', async () => {
    const { manager, sessionId, sent } = await open();
    expect(await manager.insertRows(sessionId, BATCH)).toMatchObject({ success: true, inserted: 2 });
    await manager.insertRows(sessionId, BATCH);
    expect(sent().filter((s) => s === 'BEGIN')).toHaveLength(1);
    expect(sent()).not.toContain('COMMIT');
    await manager.rollback(sessionId);
    expect(sent()).toContain('ROLLBACK');
  });

  it('recusa conexão somente leitura e sessão com auto-commit, sem mandar nada ao banco', async () => {
    for (const { manager, sessionId, sent } of [await open({ readOnly: true }), await open({}, true)]) {
      const result = await manager.insertRows(sessionId, BATCH);
      expect(result.error).toMatch(/somente leitura|modo manual/);
      expect(sent().some((s) => s.startsWith('INSERT') || s === 'BEGIN')).toBe(false);
    }
  });

  it('conexão que caiu fecha a sessão', async () => {
    const { manager, sessionId, client } = await open();
    client.query.mockRejectedValue(new Error('Connection terminated unexpectedly'));
    expect((await manager.insertRows(sessionId, BATCH)).error).toContain('A conexão caiu');
    await expect(manager.insertRows(sessionId, BATCH)).rejects.toThrow();
  });
});
