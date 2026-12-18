import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { DbAuditLog, maskSqlLiterals, pruneAuditFiles } from './dbAuditLog';

const conn: DatabaseConnectionConfig = {
  id: 'cli',
  name: 'Cliente X',
  type: 'oracle',
  host: '10.0.0.5',
  port: 1521,
  database: 'WINT',
  user: 'consulta',
  password: 'nao-pode-aparecer'
};

const dirs: string[] = [];
function tempDir(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dbaudit-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

describe('maskSqlLiterals', () => {
  it('troca strings e números por ? e mantém identificadores', () => {
    expect(maskSqlLiterals("SELECT nome FROM pcclient WHERE cgcent = '123.456.789-00' AND codcli = 42")).toBe(
      'SELECT nome FROM pcclient WHERE cgcent = ? AND codcli = ?'
    );
    expect(maskSqlLiterals('SELECT t1.col2 FROM tab_3 t1 WHERE t1.vl > 10.5')).toBe('SELECT t1.col2 FROM tab_3 t1 WHERE t1.vl > ?');
  });

  it("aspas escapadas, q'[...]' do Oracle e comentários", () => {
    expect(maskSqlLiterals("UPDATE t SET obs = 'D''Ávila' WHERE id = 1")).toBe('UPDATE t SET obs = ? WHERE id = ?');
    expect(maskSqlLiterals("SELECT q'[it's]' FROM dual")).toBe('SELECT ? FROM dual');
    expect(maskSqlLiterals('SELECT 1 FROM dual -- cpf 12345678900\n/* joao@x.com */')).toBe('SELECT ? FROM dual');
  });

  it('não mascara nomes entre aspas duplas', () => {
    expect(maskSqlLiterals('SELECT "COL1" FROM "T2"')).toBe('SELECT "COL1" FROM "T2"');
  });
});

describe('DbAuditLog', () => {
  it('grava uma linha JSON por comando, sem senha, sem valores de bind e com o SQL mascarado', async () => {
    const dir = tempDir();
    const log = new DbAuditLog(dir, 'mcp', () => new Date('2026-12-18T10:00:00Z'));
    await log.record(conn, 'query', { success: true, rowCount: 3, durationMs: 12 }, "SELECT * FROM pcclient WHERE email = 'a@b.com'", {
      email: 'a@b.com'
    });

    const content = fs.readFileSync(path.join(dir, 'db-2026-12.jsonl'), 'utf8');
    expect(content).not.toContain('a@b.com');
    expect(content).not.toContain('nao-pode-aparecer');
    const entry = JSON.parse(content.trim());
    expect(entry).toMatchObject({
      origin: 'mcp',
      action: 'query',
      kind: 'select',
      sql: 'SELECT * FROM pcclient WHERE email = ?',
      bindNames: ['email'],
      success: true,
      rowCount: 3,
      connection: { name: 'Cliente X', host: '10.0.0.5', database: 'WINT', user: 'consulta' }
    });
    expect(entry.osUser).toBeTruthy();
  });

  it('marca comando barrado pela trava', async () => {
    const dir = tempDir();
    const log = new DbAuditLog(dir, 'servidor', () => new Date('2026-12-18T10:00:00Z'));
    await log.record(conn, 'query', { success: false, blocked: true, error: 'somente leitura' }, 'DELETE FROM pcpedc WHERE numped = 9');
    const entry = JSON.parse(fs.readFileSync(path.join(dir, 'db-2026-12.jsonl'), 'utf8').trim());
    expect(entry).toMatchObject({ blocked: true, kind: 'dml', sql: 'DELETE FROM pcpedc WHERE numped = ?' });
  });

  it('sem pasta não grava nada', async () => {
    const log = new DbAuditLog(undefined);
    expect(log.enabled).toBe(false);
    await expect(log.record(conn, 'commit', { success: true })).resolves.toBeUndefined();
  });
});

describe('pruneAuditFiles', () => {
  it('apaga só arquivos mensais mais antigos que a retenção', () => {
    const dir = tempDir();
    for (const name of ['db-2025-11.jsonl', 'db-2025-12.jsonl', 'db-2026-12.jsonl', 'outro.txt']) {
      fs.writeFileSync(path.join(dir, name), '');
    }
    const removed = pruneAuditFiles(dir, new Date(2026, 11, 18), 12);
    expect(removed).toEqual(['db-2025-11.jsonl']);
    expect(fs.readdirSync(dir).sort()).toEqual(['db-2025-12.jsonl', 'db-2026-12.jsonl', 'outro.txt']);
  });
});
