import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SqlSnippet } from '../../../../shared/types';
import { useDatabaseSnippets } from './useDatabaseSnippets';

vi.mock('../../components/ToastHost', () => ({ showToast: vi.fn() }));
vi.mock('../../components/ui/confirmService', () => ({ requestConfirm: vi.fn(async () => true) }));

const snippet = (id: string): SqlSnippet => ({ id, title: id, category: 'x', sql: 'SELECT 1', dbType: 'all' });

function renderSnippets(setCustomSnippets: () => void) {
  let hook!: ReturnType<typeof useDatabaseSnippets>;
  const Probe: React.FC = () => {
    hook = useDatabaseSnippets({ customSnippets: [snippet('a'), snippet('b')], setCustomSnippets, sql: '', setSql: vi.fn(), activeConnection: null, executeSql: vi.fn() });
    return null;
  };
  renderToStaticMarkup(<Probe />);
  return hook;
}

afterEach(() => vi.unstubAllGlobals());

describe('useDatabaseSnippets', () => {
  it('só muda a lista depois de gravada', async () => {
    const saveSettings = vi.fn(async () => ({}));
    saveSettings.mockRejectedValueOnce(new Error('ocupado'));
    vi.stubGlobal('window', { electronAPI: { saveSettings } });
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
    const setList = vi.fn();
    const hook = renderSnippets(setList);

    await hook.handleDeleteCustomSnippet('a');
    expect(setList).not.toHaveBeenCalled();
    await hook.handleDeleteCustomSnippet('a');
    expect(setList).toHaveBeenCalledWith([snippet('b')]);
  });
});
