import { describe, expect, it } from 'vitest';
import { oracleConnectString } from './databaseOracle';

describe('oracleConnectString', () => {
  it('usa a forma curta por nome do serviço e o descritor por SID', () => {
    expect(oracleConnectString({ host: 'h', port: 1538, database: 'FREEPDB1', oracleMode: 'serviceName' })).toBe('h:1538/FREEPDB1');
    expect(oracleConnectString({ host: 'h', port: 0, database: 'XE' })).toBe('h:1521/XE');
    expect(oracleConnectString({ host: 'h', port: 1521, database: 'XE', oracleMode: 'sid' })).toBe(
      '(DESCRIPTION=(ADDRESS=(PROTOCOL=TCP)(HOST=h)(PORT=1521))(CONNECT_DATA=(SID=XE)))'
    );
  });
});
