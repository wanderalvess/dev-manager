import { describe, expect, it } from 'vitest';
import { BACKUP_TOOLS, RESTORE_TOOLS, backupToolsSummary } from './backupTools';

describe('backupTools', () => {
  it('inclui o pg_restore, usado nos backups .dump do Postgres', () => {
    expect(RESTORE_TOOLS.map((t) => t.field)).toContain('pgRestorePath');
  });

  it('não repete campo entre backup e restauração', () => {
    const fields = [...BACKUP_TOOLS, ...RESTORE_TOOLS].map((t) => t.field);
    expect(new Set(fields).size).toBe(fields.length);
  });

  it('resume quantos programas têm caminho próprio', () => {
    expect(backupToolsSummary({})).toBe('usando o PATH');
    expect(backupToolsSummary({ pgDumpPath: '  ' })).toBe('usando o PATH');
    expect(backupToolsSummary({ pgDumpPath: 'a', pgRestorePath: 'b' })).toBe('2 de 7 com caminho próprio');
  });
});
