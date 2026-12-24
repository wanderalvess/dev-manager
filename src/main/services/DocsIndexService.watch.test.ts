import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const chokidar = vi.hoisted(() => {
  const watched: Array<{ root: string; closed: boolean }> = [];
  const watch = (root: string) => {
    const entry = { root, closed: false };
    watched.push(entry);
    const watcher = {
      on: () => watcher,
      close: async () => {
        entry.closed = true;
      }
    };
    return watcher;
  };
  return { watched, watch };
});
vi.mock('chokidar', () => ({ watch: chokidar.watch }));

import { DocsIndexService } from './DocsIndexService';

const activeRoots = () => chokidar.watched.filter((w) => !w.closed).map((w) => w.root);

describe('DocsIndexService: pastas observadas', () => {
  let dir: string;
  let settings: { projectsPath: string; docFolders: Array<{ path: string; label: string }>; indexProjectsDocs?: boolean };
  let service: DocsIndexService;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-watch-'));
    vi.stubEnv('APPDATA', dir);
    vi.stubEnv('HOME', dir);
    chokidar.watched.length = 0;
    settings = { projectsPath: dir, docFolders: [] };
    service = new DocsIndexService({ getSettings: () => settings } as any, { listProjects: async () => [] } as any);
  });

  afterEach(() => {
    service.stopWatching();
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const addFolder = (name: string) => {
    const folder = path.join(dir, name);
    settings = { ...settings, docFolders: [...settings.docFolders, { path: folder, label: name }] };
    return folder;
  };

  it('passa a observar a pasta adicionada depois de ligar', async () => {
    const first = addFolder('manuais');
    await service.applySettingsToWatch({ autoReindexOnChange: true }, true);
    expect(activeRoots()).toEqual([first]);

    const second = addFolder('specs');
    await service.applySettingsToWatch({ docFolders: settings.docFolders }, true);
    expect(activeRoots()).toEqual([first, second]);
  });

  it('liga mesmo quando ainda não havia pasta nenhuma', async () => {
    await service.applySettingsToWatch({ autoReindexOnChange: true }, true);
    expect(service.isWatching()).toBe(false);
    const folder = addFolder('manuais');
    await service.applySettingsToWatch({ docFolders: settings.docFolders }, true);
    expect(activeRoots()).toEqual([folder]);
  });

  it('não observa em dobro quando dois salvamentos chegam juntos', async () => {
    const folder = addFolder('manuais');
    const changes = { docFolders: settings.docFolders };
    await Promise.all([service.applySettingsToWatch(changes, true), service.applySettingsToWatch(changes, true)]);
    expect(activeRoots()).toEqual([folder]);
  });

  it('desligado não observa, e configuração de outra tela não mexe em nada', async () => {
    addFolder('manuais');
    await service.applySettingsToWatch({ docFolders: settings.docFolders }, false);
    expect(activeRoots()).toEqual([]);
    await service.applySettingsToWatch({ karafPath: 'C:\\karaf' }, true);
    expect(chokidar.watched).toEqual([]);
  });
});
