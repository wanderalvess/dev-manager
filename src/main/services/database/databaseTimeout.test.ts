import { createServer, type AddressInfo, type Server, type Socket } from 'net';
import mysql from 'mysql2';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import type { CachedConnection, DatabaseContext } from './databaseContext';
import { withConnection } from './databaseConnection';
import { executeMysql, getMysqlConnection } from './databaseMysql';
import { executePostgres, getPgClient } from './databasePostgres';

// O limite mínimo do cadastro é 10 segundos: aqui ele é curto para o teste não esperar
const limit = vi.hoisted(() => ({ ms: 150 }));
vi.mock('../../../shared/dbQueryTimeout', async (original) => ({
  ...(await original<typeof import('../../../shared/dbQueryTimeout')>()),
  queryTimeoutMs: () => limit.ms
}));

const config = (type: 'mysql' | 'postgres', port: number) =>
  ({ id: 'c', name: 'c', type, host: '127.0.0.1', port, database: 'd', user: 'u', password: 'p' }) as DatabaseConnectionConfig;

const context = (idleMs = 50) => {
  const ctx = {
    connCache: new Map<string, Promise<CachedConnection>>(),
    idleMs,
    resolveConnectionConfig: (c: DatabaseConnectionConfig) => c,
    interpolateBinds: (sql: string) => sql,
    getMysqlConnection,
    getPgClient
  } as unknown as DatabaseContext;
  ctx.withConnection = (...args) => withConnection(ctx, ...args);
  return ctx;
};

const portOf = (server: { address(): unknown }) => (server.address() as AddressInfo).port;

/** Servidor MySQL de mentira com o protocolo de verdade: LENTA não responde até alguém mandar o KILL QUERY. */
async function fakeMysql() {
  const clients = new Map<number, any>();
  const received: string[] = [];
  // O servidor de mentira do mysql2 numera os pacotes de outro jeito, e o driver avisa a cada resposta
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const server: any = (mysql as any).createServer();
  server.on('connection', (conn: any) => {
    const id = clients.size + 1;
    clients.set(id, conn);
    conn.on('error', () => {});
    conn.serverHandshake({ protocolVersion: 10, serverVersion: '8.0.0', connectionId: id, statusFlags: 2, characterSet: 8, capabilityFlags: 0xffffff });
    conn.on('query', (sql: string) => {
      received.push(sql);
      const victim = /^KILL QUERY (\d+)/.exec(sql);
      if (victim) {
        clients.get(Number(victim[1])).writeError({ code: 1317, message: 'Query execution was interrupted' });
        conn.writeOk();
      } else if (!sql.includes('LENTA')) {
        conn.writeOk({ affectedRows: 1 });
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { listener: server._server as Server, received, port: portOf(server._server) };
}

/** Servidor PostgreSQL de mentira: aceita qualquer senha e responde "UPDATE 1" a tudo. */
async function fakePostgres() {
  const startups: string[] = [];
  const sockets: Socket[] = [];
  const ready = Buffer.from([0x5a, 0, 0, 0, 5, 0x49]);
  const server = createServer((socket) => {
    sockets.push(socket);
    socket.on('error', () => {});
    socket.once('data', (data) => {
      startups.push(data.toString('latin1').replace(/\0/g, ' '));
      socket.write(Buffer.concat([Buffer.from([0x52, 0, 0, 0, 8, 0, 0, 0, 0]), ready]));
      socket.on('data', () => socket.write(Buffer.concat([Buffer.from([0x43, 0, 0, 0, 13]), Buffer.from('UPDATE 1\0'), ready])));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, startups, sockets };
}

describe('limite de tempo e queda da conexão com os drivers de verdade', () => {
  const servers: Server[] = [];
  afterEach(() => {
    servers.splice(0).forEach((s) => s.close());
    vi.restoreAllMocks();
  });

  it('MySQL: interrompe o comando no servidor, devolve o erro e atende quem estava na fila', async () => {
    const { listener, received, port } = await fakeMysql();
    servers.push(listener);
    const ctx = context();
    const run = (sql: string) => executeMysql(ctx, config('mysql', port), sql, 10, Date.now());

    const slow = run('UPDATE LENTA SET a = 1');
    const queued = run('UPDATE t SET a = 1');
    await expect(slow).rejects.toMatchObject({ code: 'PROTOCOL_SEQUENCE_TIMEOUT' });
    expect(received).toContain('KILL QUERY 1');
    await expect(queued).resolves.toMatchObject({ success: true, affectedRows: 1 });
  });

  it('MySQL: sem conseguir falar com o servidor, derruba a conexão em vez de esperar para sempre', async () => {
    const { listener, port } = await fakeMysql();
    const ctx = context();
    const slow = executeMysql(ctx, config('mysql', port), 'UPDATE LENTA SET a = 1', 10, Date.now());
    await vi.waitFor(() => expect(ctx.connCache.size).toBe(1));
    await [...ctx.connCache.values()][0];
    listener.close();
    await expect(slow).rejects.toMatchObject({ code: 'PROTOCOL_SEQUENCE_TIMEOUT' });
  });

  it('PostgreSQL: o servidor recebe o limite da conexão', async () => {
    const { server, startups } = await fakePostgres();
    servers.push(server);
    limit.ms = 300_000;
    const client = await getPgClient(config('postgres', portOf(server)));
    await client.end();
    expect(startups[0]).toContain('statement_timeout 300000');
  });

  // Sem o ouvinte de erro, este teste derruba o processo inteiro: era o que acontecia com o Hub
  it('PostgreSQL: o banco derruba a conexão parada, e a próxima consulta abre outra', async () => {
    const { server, startups, sockets } = await fakePostgres();
    servers.push(server);
    const ctx = context(5000);
    const run = () => executePostgres(ctx, config('postgres', portOf(server)), 'UPDATE t SET a = 1', 10, Date.now());

    await expect(run()).resolves.toMatchObject({ success: true });
    sockets[0].destroy();
    await vi.waitFor(() => expect(ctx.connCache.size).toBe(0));
    await expect(run()).resolves.toMatchObject({ success: true });
    expect(startups).toHaveLength(2);
    sockets.forEach((s) => s.destroy());
  });
});
