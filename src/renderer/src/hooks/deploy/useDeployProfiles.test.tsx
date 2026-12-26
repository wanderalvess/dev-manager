import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeployProfile } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { useDeployProfiles } from './useDeployProfiles';

vi.mock('../../components/ToastHost', () => ({ showToast: vi.fn() }));

const profile = (id: string): DeployProfile => ({ id, name: id, steps: [] });

function renderProfiles() {
  let hook!: ReturnType<typeof useDeployProfiles>;
  const Probe: React.FC = () => {
    hook = useDeployProfiles();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  return hook;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('useDeployProfiles', () => {
  it('avisa quando não grava, e o perfil recusado não entra na gravação seguinte', async () => {
    const saveSettings = vi.fn(async (_patch: unknown) => ({}));
    saveSettings.mockRejectedValueOnce(new Error('Outro programa está usando o arquivo.'));
    vi.stubGlobal('window', { electronAPI: { saveSettings } });
    const hook = renderProfiles();

    expect(await hook.handleSaveProfile(profile('recusado'))).toBe(false);
    expect(showToast).toHaveBeenCalledWith('O perfil de deploy não foi salvo. Outro programa está usando o arquivo.', 'error');

    expect(await hook.handleSaveProfile(profile('novo'))).toBe(true);
    expect(saveSettings).toHaveBeenLastCalledWith({ deployProfiles: [profile('novo')], activeDeployProfileId: 'novo' });
  });

  it('dois cliques seguidos se somam mesmo se a primeira gravação falhar', async () => {
    const saveSettings = vi.fn(async (_patch: unknown) => ({}));
    saveSettings.mockRejectedValueOnce(new Error('ocupado'));
    vi.stubGlobal('window', { electronAPI: { saveSettings } });
    const hook = renderProfiles();

    await Promise.all([hook.handleSaveProfile(profile('a')), hook.handleSaveProfile(profile('b'))]);
    expect(saveSettings).toHaveBeenLastCalledWith({ deployProfiles: [profile('a'), profile('b')], activeDeployProfileId: 'b' });
  });
});
