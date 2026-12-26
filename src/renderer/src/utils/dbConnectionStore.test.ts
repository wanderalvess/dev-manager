import { describe, expect, it, vi } from 'vitest';
import type { AppSettings, BackupConfig, DatabaseConnectionConfig } from '../../../shared/types';
import { dropBackupConfig, removeConnection, storeConnection } from './dbConnectionStore';

const conn = (id: string, name: string): DatabaseConnectionConfig => ({ id, name, type: 'postgres', host: 'h', port: 5432, database: 'd', user: 'u', password: '' });

function fakeApi(initial: DatabaseConnectionConfig[]) {
  let settings = { databaseConnections: initial } as AppSettings;
  return {
    getSettings: vi.fn(async () => settings),
    saveSettings: vi.fn(async (patch: Partial<AppSettings>) => (settings = { ...settings, ...patch }))
  };
}

describe('storeConnection', () => {
  it('troca o nome e mantém o que outra tela gravou nesse meio tempo', async () => {
    const api = fakeApi([conn('a', 'Oracle Local'), conn('b', 'Criada em outra tela')]);
    const saved = await storeConnection(api, conn('a', 'PDV homologação'));
    expect(saved.map((c) => c.name)).toEqual(['PDV homologação', 'Criada em outra tela']);
  });
  it('repassa a falha de gravação', async () => {
    const api = fakeApi([conn('a', 'A')]);
    api.saveSettings.mockRejectedValueOnce(new Error('EPERM'));
    await expect(storeConnection(api, conn('a', 'B'))).rejects.toThrow('EPERM');
  });
});

describe('removeConnection', () => {
  it('tira só a pedida', async () => {
    expect((await removeConnection(fakeApi([conn('a', 'A'), conn('b', 'B')]), 'a')).map((c) => c.id)).toEqual(['b']);
  });
});

describe('dropBackupConfig', () => {
  const backup = (connectionId: string) => ({ connectionId }) as BackupConfig;
  const apiWith = (backupConfigs: BackupConfig[]) => ({
    getSettings: vi.fn(async () => ({ backupConfigs }) as AppSettings),
    saveSettings: vi.fn(async (patch: Partial<AppSettings>) => patch as AppSettings)
  });

  it('parte do que está gravado agora e tira só a conexão excluída', async () => {
    const api = apiWith([backup('a'), backup('b')]);
    await dropBackupConfig(api, 'a');
    expect(api.saveSettings).toHaveBeenCalledWith({ backupConfigs: [backup('b')] });
  });
  it('não grava nada quando a conexão não tinha backup', async () => {
    const api = apiWith([backup('b')]);
    await dropBackupConfig(api, 'a');
    expect(api.saveSettings).not.toHaveBeenCalled();
  });
});
