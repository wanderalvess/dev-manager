import { describe, expect, it } from 'vitest';
import type { BackupConfig } from '../../../shared/types';
import { buildBackupConfig, hasUnsavedBackupConfig, isBackupScheduled, type BackupConfigFields } from './backupConfigDraft';
import { getDefaultBackupCommandTemplate } from './backupCommandPreview';

const connection = { id: 'c1', type: 'oracle' as const };
/** Como a tela abre para uma conexão sem nada salvo. */
const initial: BackupConfigFields = {
  backupFolder: '',
  backupCron: '',
  backupScheduleEnabled: true,
  backupRetentionCount: '',
  backupRetentionDays: '',
  backupCompress: false,
  backupOracleDirectory: 'DATA_PUMP_DIR',
  useCustomBackupCommand: false,
  customBackupCommand: getDefaultBackupCommandTemplate('oracle'),
  drillCron: '',
  drillScheduleEnabled: true,
  drillScratchConnectionId: ''
};
const draft = (overrides: Partial<BackupConfigFields> = {}): BackupConfig => buildBackupConfig(connection, { ...initial, ...overrides });

describe('hasUnsavedBackupConfig', () => {
  it('não acusa alteração em conexão nova nem em config salva só com os campos obrigatórios', () => {
    expect(hasUnsavedBackupConfig(connection, draft(), undefined)).toBe(false);
    expect(hasUnsavedBackupConfig(connection, draft({ backupFolder: 'C:\\b' }), { connectionId: 'c1', destinationFolder: 'C:\\b' })).toBe(false);
  });

  it('acusa frequência, retenção e teste de restauração editados', () => {
    const saved = draft({ backupFolder: 'C:\\b', backupCron: '0 2 * * *', backupRetentionCount: '5' });
    const same = { backupFolder: 'C:\\b', backupCron: '0 2 * * *', backupRetentionCount: '5' };
    expect(hasUnsavedBackupConfig(connection, draft(same), saved)).toBe(false);
    expect(hasUnsavedBackupConfig(connection, draft({ ...same, backupCron: '0 * * * *' }), saved)).toBe(true);
    expect(hasUnsavedBackupConfig(connection, draft({ ...same, backupRetentionCount: '' }), saved)).toBe(true);
    expect(hasUnsavedBackupConfig(connection, draft({ ...same, drillCron: '0 4 * * *' }), saved)).toBe(true);
  });
});

describe('isBackupScheduled', () => {
  it('só vale com frequência salva e rotina ligada', () => {
    expect(isBackupScheduled(undefined)).toBe(false);
    expect(isBackupScheduled({ connectionId: 'c1', destinationFolder: 'x', cronExpression: '0 2 * * *' })).toBe(true);
    expect(isBackupScheduled({ connectionId: 'c1', destinationFolder: 'x', cronExpression: '0 2 * * *', enabled: false })).toBe(false);
  });
});
