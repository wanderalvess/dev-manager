import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeployProfile } from '../../../../shared/types';
import { useDeployRunner } from './useDeployRunner';

vi.mock('../karafConsole/KarafConsoleContext', () => ({
  useKarafConsole: () => ({
    logs: [],
    setLogs: vi.fn(),
    setOpen: vi.fn(),
    streamRemainderRef: { current: '' },
    flushRemainder: vi.fn()
  })
}));

const profile = (id: string, enabled = true): DeployProfile => ({
  id,
  name: id,
  steps: [{ id: `${id}-1`, name: 'Build', type: 'maven-build', enabled }]
});

/** Uma renderização só, como no clique: o hook ainda enxerga o perfil ativo anterior. */
function renderRunner(active: DeployProfile) {
  let runner!: ReturnType<typeof useDeployRunner>;
  const Probe: React.FC = () => {
    runner = useDeployRunner({ profiles: [active], activeProfile: active, setActiveProfileId: vi.fn() });
    return null;
  };
  renderToStaticMarkup(<Probe />);
  return runner;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useDeployRunner.runProfile', () => {
  it('roda o perfil recebido (a cadeia recém-salva), e não o que está ativo na tela', async () => {
    const runDeployProfile = vi.fn(async () => ({ success: true }));
    vi.stubGlobal('window', { electronAPI: { runDeployProfile } });
    const chain = profile('cadeia');

    expect(await renderRunner(profile('ativo')).runProfile(chain)).toBe(true);
    expect(runDeployProfile).toHaveBeenCalledTimes(1);
    expect(runDeployProfile).toHaveBeenCalledWith(chain);
  });

  it('sem etapa marcada, não executa nada', async () => {
    const runDeployProfile = vi.fn();
    vi.stubGlobal('window', { electronAPI: { runDeployProfile } });

    expect(await renderRunner(profile('ativo')).runProfile(profile('vazio', false))).toBe(false);
    expect(runDeployProfile).not.toHaveBeenCalled();
  });
});
