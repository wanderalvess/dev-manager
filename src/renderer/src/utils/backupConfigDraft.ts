import type { BackupConfig, DatabaseConnectionConfig } from '../../../shared/types';
import { getDefaultBackupCommandTemplate } from './backupCommandPreview';
import { parseOptionalNumber } from './backupModalUtils';

type BackupConnection = Pick<DatabaseConnectionConfig, 'id' | 'type'>;

export interface BackupConfigFields {
  backupFolder: string;
  backupCron: string;
  backupScheduleEnabled: boolean;
  backupRetentionCount: string;
  backupRetentionDays: string;
  backupCompress: boolean;
  backupOracleDirectory: string;
  useCustomBackupCommand: boolean;
  customBackupCommand: string;
  drillCron: string;
  drillScheduleEnabled: boolean;
  drillScratchConnectionId: string;
}

/** Config no formato salvo, a partir do que está nos campos da tela. */
export function buildBackupConfig(connection: BackupConnection, fields: BackupConfigFields): BackupConfig {
  return {
    connectionId: connection.id,
    destinationFolder: fields.backupFolder.trim(),
    cronExpression: fields.backupCron.trim() || undefined,
    enabled: fields.backupScheduleEnabled,
    retentionCount: parseOptionalNumber(fields.backupRetentionCount),
    retentionDays: parseOptionalNumber(fields.backupRetentionDays),
    compress: fields.backupCompress,
    oracleDirectory: connection.type === 'oracle' ? fields.backupOracleDirectory.trim() || undefined : undefined,
    useCustomCommand: fields.useCustomBackupCommand,
    customCommand: fields.customBackupCommand.trim() || undefined,
    restoreDrillCronExpression: fields.drillCron.trim() || undefined,
    restoreDrillEnabled: fields.drillScheduleEnabled,
    restoreDrillScratchConnectionId: fields.drillScratchConnectionId || undefined
  };
}

/** Valores comparáveis: campo ausente vale o mesmo que o padrão com que a tela abre. */
const comparable = (connection: BackupConnection, config: BackupConfig | undefined): string =>
  JSON.stringify([
    config?.destinationFolder || '',
    config?.cronExpression || '',
    config?.enabled !== false,
    config?.retentionCount ?? null,
    config?.retentionDays ?? null,
    Boolean(config?.compress),
    connection.type === 'oracle' ? config?.oracleDirectory || 'DATA_PUMP_DIR' : '',
    Boolean(config?.useCustomCommand),
    config?.customCommand || getDefaultBackupCommandTemplate(connection.type),
    config?.restoreDrillCronExpression || '',
    config?.restoreDrillEnabled !== false,
    config?.restoreDrillScratchConnectionId || ''
  ]);

export const hasUnsavedBackupConfig = (connection: BackupConnection, draft: BackupConfig, saved: BackupConfig | undefined): boolean =>
  comparable(connection, draft) !== comparable(connection, saved);

/** O agendamento que está valendo é o salvo, não o que está sendo editado. */
export const isBackupScheduled = (saved: BackupConfig | undefined): boolean => Boolean(saved?.cronExpression && saved.enabled !== false);
