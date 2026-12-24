import { describe, expect, it, vi } from 'vitest';
import type { DatabaseConnectionConfig } from '../../shared/types';
import { DatabaseService } from './DatabaseService';
import type { DbAuditLog } from './database/dbAuditLog';

const base: DatabaseConnectionConfig = {
  id: 'cli',
  name: 'Cliente X',
  type: 'postgres',
  host: '10.0.0.5',
  port: 5432,
  database: 'erp',
  user: 'consulta',
  password: 'p'
};

function pgClient() {
  return {
    query: vi.fn().mockImplementation(async (query: string | { text: string }) => {
      const sql = typeof query === 'string' ? query : query.text;
      if (/pg_backend_pid/.test(sql)) return { rows: [{ pid: 1 }], fields: [{ name: 'pid' }] };
      if (/^\s*select/i.test(sql)) return { rows: [{ a: 1 }], fields: [{ name: 'a' }], rowCount: 1 };
      return { rows: [], fields: [], rowCount: 2 };
    }),
    end: vi.fn().mockResolvedValue(undefined)
  };
}

/** Serviço com conexões salvas, driver falso e auditoria espiã. */
function setup(saved: DatabaseConnectionConfig[]) {
  const client = pgClient();
  const record = vi.fn().mockResolvedValue(undefined);
  const configService = { getSettings: () => ({ databaseConnections: saved }) } as any;
  const svc = new DatabaseService(configService, { auditLog: { record } as unknown as DbAuditLog });
  vi.spyOn(svc as any, 'getPgClient').mockResolvedValue(client);
  return { svc, client, record };
}

describe('trava de somente leitura no DatabaseService', () => {
  it('recusa DML numa conexão somente leitura sem tocar no banco, mesmo com config inline sem a flag', async () => {
    const { svc, client, record } = setup([{ ...base, readOnly: true }]);
    const res = await svc.executeQuery({ ...base, id: 'custom', readOnly: false }, 'DELETE FROM pedidos WHERE id = 9');

    expect(res.success).toBe(false);
    expect(res.blocked).toBe(true);
    expect(res.error).toMatch(/somente leitura/);
    expect(client.query).not.toHaveBeenCalled();
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ host: '10.0.0.5' }),
      'query',
      expect.objectContaining({ success: false, blocked: true }),
      'DELETE FROM pedidos WHERE id = 9',
      undefined
    );
  });

  it('deixa SELECT passar e audita', async () => {
    const { svc, client, record } = setup([{ ...base, readOnly: true }]);
    const res = await svc.executeQuery(base, 'SELECT a FROM t');
    expect(res.success).toBe(true);
    expect(client.query).toHaveBeenCalled();
    expect(record).toHaveBeenCalledWith(expect.anything(), 'query', expect.objectContaining({ success: true, rowCount: 1 }), 'SELECT a FROM t', undefined);
  });

  it('mutação do grid é barrada e auditada uma vez, só com nomes de colunas', async () => {
    const { svc, client, record } = setup([{ ...base, readOnly: true }]);
    const res = await svc.updateRow(base, 'clientes', { email: 'x@y.com' }, { id: 1 });
    expect(res.blocked).toBe(true);
    expect(client.query).not.toHaveBeenCalled();
    expect(record).toHaveBeenCalledTimes(1);
    expect(record.mock.calls[0][1]).toBe('update');
    expect(record.mock.calls[0][3]).toBe('UPDATE clientes SET email WHERE id');
    expect(JSON.stringify(record.mock.calls[0])).not.toContain('x@y.com');
  });

  it('sessão do editor também recusa, e commit/rollback são auditados', async () => {
    const { svc, record } = setup([{ ...base, readOnly: true }]);
    const s = await svc.openSession(base, false);
    const res = await svc.executeInSession(s.sessionId, 'UPDATE t SET a = 1');
    expect(res.blocked).toBe(true);
    await svc.rollbackSession(s.sessionId);
    expect(record.mock.calls.map((c) => c[1])).toEqual(['session', 'rollback']);
    await svc.closeAllSessions();
  });

  it('conexão comum continua aceitando escrita', async () => {
    const { svc, client } = setup([base]);
    const res = await svc.executeQuery(base, 'UPDATE t SET a = 1');
    expect(res.success).toBe(true);
    expect(client.query).toHaveBeenCalled();
  });

  it('consultas internas (metadados) não entram na auditoria', async () => {
    const { svc, record } = setup([base]);
    await svc.listTables(base);
    expect(record).not.toHaveBeenCalled();
  });
});
