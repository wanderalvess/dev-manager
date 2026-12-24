import type { AppSettings } from '../../../shared/types';

export type BackupToolField =
  | 'pgDumpPath'
  | 'expdpPath'
  | 'mysqldumpPath'
  | 'psqlPath'
  | 'pgRestorePath'
  | 'impdpPath'
  | 'mysqlPath';

export interface BackupTool {
  field: BackupToolField;
  label: string;
  placeholder: string;
}

/** Programas que fazem o backup. */
export const BACKUP_TOOLS: BackupTool[] = [
  { field: 'pgDumpPath', label: 'pg_dump (Postgres)', placeholder: 'Ex: C:\\Program Files\\PostgreSQL\\17\\bin\\pg_dump.exe' },
  { field: 'expdpPath', label: 'expdp (Oracle)', placeholder: 'Ex: C:\\oracle\\instantclient\\expdp.exe' },
  { field: 'mysqldumpPath', label: 'mysqldump (MySQL)', placeholder: 'Ex: C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe' }
];

/** Programas que restauram: o Postgres usa psql para .sql e pg_restore para .dump. */
export const RESTORE_TOOLS: BackupTool[] = [
  { field: 'psqlPath', label: 'psql (Postgres, arquivos .sql)', placeholder: 'Ex: C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe' },
  {
    field: 'pgRestorePath',
    label: 'pg_restore (Postgres, arquivos .dump)',
    placeholder: 'Ex: C:\\Program Files\\PostgreSQL\\17\\bin\\pg_restore.exe'
  },
  { field: 'impdpPath', label: 'impdp (Oracle)', placeholder: 'Ex: C:\\oracle\\instantclient\\impdp.exe' },
  { field: 'mysqlPath', label: 'mysql (MySQL)', placeholder: 'Ex: C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysql.exe' }
];

const TOTAL = BACKUP_TOOLS.length + RESTORE_TOOLS.length;

/** Resumo da Visão geral: quantas ferramentas têm caminho próprio; sem nenhuma, todas saem do PATH. */
export function backupToolsSummary(settings: Partial<AppSettings>): string {
  const configured = [...BACKUP_TOOLS, ...RESTORE_TOOLS].filter((tool) => settings[tool.field]?.trim()).length;
  return configured === 0 ? 'usando o PATH' : `${configured} de ${TOTAL} com caminho próprio`;
}
