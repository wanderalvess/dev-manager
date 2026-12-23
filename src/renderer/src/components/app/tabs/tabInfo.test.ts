import { describe, expect, it } from 'vitest';
import { APP_MODULE_IDS } from '../../../../../shared/appModules';
import { getTabInfo } from './tabInfo';

describe('getTabInfo', () => {
  it('tem nome e ícone para toda página que pode abrir em aba', () => {
    const missing = [...APP_MODULE_IDS, 'integrations', 'settings', 'help'].filter((id) => !getTabInfo(id));
    expect(missing).toEqual([]);
  });
});
