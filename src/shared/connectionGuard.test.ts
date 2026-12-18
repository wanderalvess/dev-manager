import { describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from './types';
import { isReadOnlyConnection, isSameConnectionTarget, readOnlyRefusal } from './connectionGuard';

const conn = (over: Partial<DatabaseConnectionConfig> = {}): DatabaseConnectionConfig => ({
  id: 'cli',
  name: 'Cliente X',
  type: 'oracle',
  host: '10.0.0.5',
  port: 1521,
  database: 'WINT',
  user: 'consulta',
  ...over
});

describe('isSameConnectionTarget', () => {
  it('mesmo id ou mesmo host/porta/banco, sem olhar o usuário', () => {
    expect(isSameConnectionTarget(conn(), conn({ id: 'outro', user: 'winthor' }))).toBe(true);
    expect(isSameConnectionTarget(conn(), conn({ host: 'x', port: 1 }))).toBe(true);
    expect(isSameConnectionTarget(conn(), conn({ id: 'outro', database: 'OUTRO' }))).toBe(false);
    expect(isSameConnectionTarget(conn(), conn({ id: 'outro', port: '1521' as unknown as number }))).toBe(true);
  });
});

describe('isReadOnlyConnection', () => {
  it('vale a flag da própria conexão', () => {
    expect(isReadOnlyConnection(conn({ readOnly: true }), [])).toBe(true);
    expect(isReadOnlyConnection(conn(), [])).toBe(false);
  });

  it('config inline sem a flag continua travada quando uma salva com o mesmo destino é somente leitura', () => {
    const saved = [conn({ readOnly: true })];
    expect(isReadOnlyConnection(conn({ id: 'custom', readOnly: false, user: 'system' }), saved)).toBe(true);
    expect(isReadOnlyConnection(conn({ id: 'custom', database: 'DEV' }), saved)).toBe(false);
  });
});

describe('readOnlyRefusal', () => {
  const ro = conn({ readOnly: true });

  it('deixa passar consultas', () => {
    expect(readOnlyRefusal(ro, [], 'SELECT * FROM pcclient WHERE codcli = 1')).toBeNull();
    expect(readOnlyRefusal(ro, [], 'WITH a AS (SELECT 1 FROM dual) SELECT * FROM a')).toBeNull();
  });

  it('recusa DML, DDL, PL/SQL, FOR UPDATE e lote com escrita escondida', () => {
    for (const sql of [
      'UPDATE pcclient SET cliente = 1',
      'DELETE FROM pcpedc',
      'DROP TABLE x',
      'BEGIN NULL; END;',
      'SELECT * FROM pcclient FOR UPDATE',
      'SELECT 1 FROM dual; TRUNCATE TABLE x'
    ]) {
      expect(readOnlyRefusal(ro, [], sql)).toMatch(/somente leitura/);
    }
  });

  it('config inline cita o nome da conexão salva que travou', () => {
    const msg = readOnlyRefusal(conn({ id: 'custom', name: 'inline' }), [ro], 'DELETE FROM t');
    expect(msg).toContain('"Cliente X"');
  });

  it('conexão comum não é afetada', () => {
    expect(readOnlyRefusal(conn(), [], 'DELETE FROM t')).toBeNull();
  });
});
