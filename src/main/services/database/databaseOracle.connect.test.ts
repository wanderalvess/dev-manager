import { createRequire } from 'module';
import { describe, expect, it, vi } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import type { DatabaseContext } from './databaseContext';
import { getOracleConnection, oracleConnectString, setOracleCallTimeout } from './databaseOracle';

describe('oracleConnectString', () => {
  const limits = '(CONNECT_TIMEOUT=30)(TRANSPORT_CONNECT_TIMEOUT=10)';

  it('por serviço ou por SID, sai com limite para conectar', () => {
    expect(oracleConnectString({ host: ' h ', port: 1538, database: 'orcl.empresa.com', oracleMode: 'serviceName' })).toBe(
      `(DESCRIPTION=${limits}(ADDRESS=(PROTOCOL=TCP)(HOST=h)(PORT=1538))(CONNECT_DATA=(SERVICE_NAME=orcl.empresa.com)))`
    );
    expect(oracleConnectString({ host: 'h', port: 0, database: 'XE' })).toContain('(PORT=1521)');
    expect(oracleConnectString({ host: 'h', port: 1521, database: 'XE', oracleMode: 'sid' })).toBe(
      `(DESCRIPTION=${limits}(ADDRESS=(PROTOCOL=TCP)(HOST=h)(PORT=1521))(CONNECT_DATA=(SID=XE)))`
    );
  });

  it('serviço com extras do Easy Connect continua na forma curta', () => {
    expect(oracleConnectString({ host: 'h', port: 1521, database: 'orcl:dedicated' })).toBe('h:1521/orcl:dedicated');
  });
});

describe('limite de tempo da conexão Oracle', () => {
  const config = { id: 'a', name: 'A', type: 'oracle', host: 'h', port: 1521, database: 'X', user: 'u', password: 'p' } as DatabaseConnectionConfig;
  const contextWith = (oracledb: unknown) =>
    ({ requireNative: () => oracledb, getOracleBinaryDir: () => undefined, oracleClientInitialized: false }) as unknown as DatabaseContext;

  it('o driver instalado guarda o limite na conexão, não nas opções do execute', () => {
    const oracledb = createRequire(import.meta.url)('oracledb');
    expect(Object.getOwnPropertyDescriptor(oracledb.Connection.prototype, 'callTimeout')?.set).toBeTypeOf('function');
  });

  it('toda conexão aberta sai com o limite: 60 segundos, ou o que estiver no cadastro', async () => {
    const conn: any = {};
    const { conn: opened } = await getOracleConnection(contextWith({ getConnection: async () => conn }), config);
    expect(opened.callTimeout).toBe(60_000);
    const slow = await getOracleConnection(contextWith({ getConnection: async () => ({}) }), { ...config, queryTimeoutSeconds: 300 });
    expect((slow.conn as any).callTimeout).toBe(300_000);
  });

  it('vale também quando só conecta depois de ligar o Modo Thick', async () => {
    const conn: any = {};
    const getConnection = vi.fn().mockRejectedValueOnce(new Error('NJS-138: versão antiga')).mockResolvedValueOnce(conn);
    const { conn: opened } = await getOracleConnection(contextWith({ getConnection, initOracleClient: vi.fn() }), config);
    expect(opened.callTimeout).toBe(60_000);
    expect(getConnection).toHaveBeenCalledTimes(2);
  });

  it('cliente antigo, que não aceita o limite, continua conectando', () => {
    const conn = Object.defineProperty({}, 'callTimeout', {
      set() {
        throw new Error('DPI-1050: Oracle Client library is at version 12.2 but version 18.1 or higher is needed');
      }
    });
    expect(() => setOracleCallTimeout(conn, 1000)).not.toThrow();
  });
});
