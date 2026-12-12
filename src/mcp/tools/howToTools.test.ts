import { describe, it, expect } from 'vitest';
import type { AppSettings } from '../../shared/types';
import { collectHowToFacts } from './howToTools';

describe('collectHowToFacts', () => {
  it('lê configuração, porta e cenários; falha em uma fonte vira "não pronto"', async () => {
    const facts = await collectHowToFacts({
      getSettings: () => ({ jdkPath: '/nao/existe', databaseConnections: [{ name: 'Oracle local' }], deployProfiles: [{ name: 'matcon' }] }) as unknown as AppSettings,
      isKarafRunning: async () => {
        throw new Error('ssh');
      },
      countApiScenarios: async () => 3,
      evidenceDir: '/dados/evidencias'
    });
    expect(facts).toMatchObject({
      karafRunning: false,
      karafSshPort: 8101,
      jdkExists: false,
      jiraConfigured: false,
      dbConnections: ['Oracle local'],
      deployProfiles: ['matcon'],
      apiScenarios: 3,
      evidenceDir: '/dados/evidencias'
    });
  });
});
