import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ServiceState } from '../../../shared/types';
import { LocalWshUpdateService, type LocalWshDeps } from './LocalWshUpdateService';

const manifest = (version: string) => `Manifest-Version: 1.0\nImplementation-Version: ${version}\nStart-Class: br.com.totvs.WinthorSmartHubeApplication\n`;
const DEPS_JSON = '[{"service":"winthor-integracao-config","version":"1.38.17.48"}]';

describe('LocalWshUpdateService', () => {
  let tmp: string;
  let root: string;
  let stage: string;
  let state: ServiceState;
  let events: string[];
  let deps: LocalWshDeps;
  let service: LocalWshUpdateService;
  const jar = () => path.join(root, 'winthor-integracao-core.jar');

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'local-wsh-'));
    root = path.join(tmp, 'winthor-integracao-core');
    stage = path.join(tmp, 'stage');
    fs.mkdirSync(root);
    fs.writeFileSync(jar(), 'jar-1.38.0.1');
    state = 'RUNNING';
    events = [];
    deps = {
      findRoot: () => root,
      serviceState: async () => state,
      startService: async () => {
        events.push('start');
        state = 'RUNNING';
        return true;
      },
      stopService: async () => {
        events.push(`stop (jar=${fs.readFileSync(jar(), 'utf8')})`);
        state = 'STOPPED';
        return true;
      },
      // O "jar" do teste é um texto "jar-<versão>": o manifest sai dele
      readJar: async (file) => ({ manifest: manifest(fs.readFileSync(file, 'utf8').replace('jar-', '')), dependencies: DEPS_JSON }),
      jarFromInstaller: async (installer) => {
        const version = fs.readFileSync(installer, 'utf8').replace('installer-', '');
        return { jar: Buffer.from(`jar-${version}`), manifest: manifest(version), dependencies: DEPS_JSON };
      },
      download: async (version, dest) => {
        events.push(`download ${version}`);
        fs.writeFileSync(dest, `installer-${version}`);
      },
      openFile: async (file) => {
        events.push(`open ${path.basename(file)}`);
        return true;
      },
      sleep: async () => undefined
    };
    service = new LocalWshUpdateService(deps, stage);
  });

  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('inspect lê a versão instalada e o estado do serviço', async () => {
    expect(await service.inspect()).toMatchObject({ success: true, version: '1.38.0.1', serviceState: 'RUNNING', backups: [] });
  });

  it('inspect sem instalação devolve só o estado do serviço', async () => {
    deps.findRoot = () => undefined;
    state = 'NOT_INSTALLED';
    expect(await service.inspect()).toEqual({ success: true, serviceState: 'NOT_INSTALLED' });
  });

  it('prepare baixa, confere a versão e não toca na instalação', async () => {
    const res = await service.prepare({ version: '1.39.22.31' });
    expect(res).toMatchObject({ success: true, version: '1.39.22.31', verdict: 'newer', requires: [{ service: 'winthor-integracao-config', version: '1.38.17.48' }] });
    expect(fs.readFileSync(jar(), 'utf8')).toBe('jar-1.38.0.1');
    expect(events).toEqual(['download 1.39.22.31']);
  });

  it('prepare recusa instalador que traz outra versão', async () => {
    deps.download = async (_v, dest) => fs.writeFileSync(dest, 'installer-1.40.0.0');
    const res = await service.prepare({ version: '1.39.22.31' });
    expect(res.success).toBe(false);
    expect(res.error).toContain('1.40.0.0');
  });

  it('apply para o serviço antes de trocar, guarda o backup e liga de novo', async () => {
    await service.prepare({ version: '1.39.22.31' });
    events.length = 0;
    const res = await service.apply('1.39.22.31');
    expect(res).toMatchObject({ success: true, started: true, backup: 'winthor-integracao-core.jar.bak-1.38.0.1' });
    // O jar ainda era o antigo quando o serviço parou
    expect(events).toEqual(['stop (jar=jar-1.38.0.1)', 'start']);
    expect(fs.readFileSync(jar(), 'utf8')).toBe('jar-1.39.22.31');
    expect(fs.readFileSync(`${jar()}.bak-1.38.0.1`, 'utf8')).toBe('jar-1.38.0.1');
  });

  it('apply sem preparar não faz nada', async () => {
    const res = await service.apply('1.39.22.31');
    expect(res.success).toBe(false);
    expect(events).toEqual([]);
  });

  it('se o Windows recusa parar o serviço, nada é trocado', async () => {
    await service.prepare({ version: '1.39.22.31' });
    deps.stopService = async () => false;
    const res = await service.apply('1.39.22.31');
    expect(res.success).toBe(false);
    expect(res.error).toContain('administrador');
    expect(fs.readFileSync(jar(), 'utf8')).toBe('jar-1.38.0.1');
  });

  it('rollback volta ao backup mais recente', async () => {
    await service.prepare({ version: '1.39.22.31' });
    await service.apply('1.39.22.31');
    const res = await service.rollback(undefined);
    expect(res).toMatchObject({ success: true, backup: 'winthor-integracao-core.jar.bak-1.38.0.1' });
    expect(fs.readFileSync(jar(), 'utf8')).toBe('jar-1.38.0.1');
  });

  it('rollback recusa nome fora do padrão', async () => {
    fs.writeFileSync(path.join(root, 'outro.jar'), 'x');
    expect((await service.rollback('..\\outro.jar')).success).toBe(false);
  });

  it('primeira instalação: baixa e abre o instalador com o nome oficial', async () => {
    const res = await service.downloadAndOpenInstaller('1.39.22.31');
    expect(res).toMatchObject({ success: true, opened: true });
    expect(events).toEqual(['download 1.39.22.31', 'open winthor-integracao-core-1.39.22.31.exe']);
  });
});
