import { describe, expect, it } from 'vitest';
import { InfrStartEnvService, type StartEnvDeps, type StartProgress } from './InfrStartEnvService';
import type { InfrContainerInfo, InfrEnvironment } from '../../../shared/infrWinthorVersion';

const c = (name: string, state = 'exited', ports = ''): InfrContainerInfo => ({ name, image: 'img', state, ports });
const env: InfrEnvironment = { name: '39', oracle: c('oracle-39'), wta: c('wta-39'), wsh: c('wsh-39') };

interface World {
  /** Estado de cada container; recebe os segundos desde que o Hub o iniciou (undefined se nunca iniciou) */
  state: Record<string, (since: number | undefined) => { state: string; health?: string; restarts?: number }>;
  api: (t: number) => { root?: number; api?: number };
  login: { ok: boolean; needsCredentials?: boolean; error?: string };
  log?: string;
  dockerError?: string;
  /** Saída do roteiro de pré-checagem do WTA (vazia = não deu para ler) */
  preflight?: string;
  /** Saída da consulta às threads do WTA, conforme os reinícios já feitos */
  threads?: (restarts: number) => string;
  /** Sessão de captura que o Hub abre ao subir */
  capture?: StartEnvDeps['capture'];
}

/** Docker, HTTP e relógio simulados: o sleep só avança o relógio. */
function build(world: World, environment: InfrEnvironment = env) {
  let t = 0;
  const startedAt: Record<string, number> = {};
  const commands: string[] = [];
  const deps: StartEnvDeps = {
    listEnvironments: async () => ({ success: true, distro: 'ubuntu2604-winthor', environments: [environment], oracles: [], wshJars: [] }),
    run: async (_distro, script) => {
      commands.push(script);
      if (world.dockerError && script.includes('docker start')) throw new Error(world.dockerError);
      const decoded = /^echo (\S+) \| base64 -d/.exec(script);
      if (decoded) return Buffer.from(decoded[1], 'base64').toString().includes('jstack') ? world.threads?.(commands.filter((x) => x.includes('docker restart')).length) ?? '' : world.preflight ?? '';
      const again = /docker restart -t 30 (\S+)/.exec(script);
      if (again) startedAt[again[1]] = t;
      const start = /docker start (\S+)/.exec(script);
      if (start) startedAt[start[1]] = t;
      const inspect = /docker inspect -f '[^']+' (\S+)/.exec(script);
      if (inspect) {
        const s = world.state[inspect[1]]?.(startedAt[inspect[1]] === undefined ? undefined : t - startedAt[inspect[1]]);
        return s ? `${s.state}|${s.health ?? ''}|${s.restarts ?? 0}` : 'MISSING';
      }
      if (script.includes('docker port')) return '0.0.0.0:8039\n';
      if (script.includes('docker logs')) return world.log ?? '';
      return '';
    },
    httpStatus: async (url, method) => {
      const a = world.api(t);
      return method === 'GET' ? a.root : a.api;
    },
    login: async () => world.login,
    capture: world.capture,
    sleep: async (ms) => {
      t += ms / 1000;
    },
    now: () => t * 1000
  };
  const progress: StartProgress[] = [];
  return { service: new InfrStartEnvService(deps), commands, progress, onProgress: (p: StartProgress) => progress.push(p) };
}

const LOCKED = 'Found one Java-level deadlock:\n"pool-29-thread-1":\n"paxweb-extender-1-thread-1":\n';
const restartsOf = (w: { commands: string[] }) => w.commands.filter((x) => x.includes('docker restart')).length;

const up = (health = 'healthy') => () => ({ state: 'running', health });

describe('InfrStartEnvService', () => {
  it('sobe banco, WTA e WSH na ordem, esperando cada um ficar pronto', async () => {
    const w = build({
      state: {
        // O banco leva 90 s para ficar saudável; os containers começam parados
        'oracle-39': (s) => (s === undefined ? { state: 'exited' } : { state: 'running', health: s < 90 ? 'starting' : 'healthy' }),
        'wta-39': (s) => (s === undefined ? { state: 'exited' } : { state: 'running' }),
        'wsh-39': (s) => (s === undefined ? { state: 'exited' } : { state: 'running' })
      },
      // O Karaf responde logo, a API do WinThor só depois de 3 min
      api: (t) => ({ root: t > 100 ? 200 : undefined, api: t > 280 ? 401 : t > 100 ? 404 : undefined }),
      login: { ok: true }
    });
    const res = await w.service.start({ name: '39' }, w.onProgress);
    expect(res).toMatchObject({ success: true, started: ['oracle-39', 'wta-39', 'wsh-39'], notes: [] });
    // A ordem dos docker start é a do plano
    const starts = w.commands.filter((x) => x.includes('docker start')).map((x) => x.split(' ').pop());
    expect(starts).toEqual(['oracle-39', 'wta-39', 'wsh-39']);
    expect(w.progress.some((p) => p.message?.includes('Esperando o banco'))).toBe(true);
    expect(w.progress.some((p) => p.message?.includes('esperando a API do WinThor'))).toBe(true);
  });

  it('não inicia o que já está no ar', async () => {
    const w = build({
      state: { 'oracle-39': up(), 'wta-39': up(), 'wsh-39': up() },
      api: () => ({ root: 200, api: 401 }),
      login: { ok: true }
    });
    const res = await w.service.start({ name: '39' });
    expect(res.success).toBe(true);
    expect(res.started).toEqual([]);
    expect(w.commands.some((x) => x.includes('docker start'))).toBe(false);
  });

  it('banco que não fica saudável no prazo é falha, com o motivo, e o WTA não sobe', async () => {
    const w = build({
      state: { 'oracle-39': () => ({ state: 'running', health: 'starting' }), 'wta-39': () => ({ state: 'exited' }), 'wsh-39': () => ({ state: 'exited' }) },
      api: () => ({}),
      login: { ok: true }
    });
    const res = await w.service.start({ name: '39' });
    expect(res.success).toBe(false);
    expect(res.failed).toBe('oracle-39');
    expect(res.error).toContain('não ficou pronto');
    expect(w.commands.some((x) => x.includes('docker start wta-39'))).toBe(false);
  });

  it('banco que sai falha na hora, com o fim do log', async () => {
    const w = build({
      state: { 'oracle-39': () => ({ state: 'exited' }), 'wta-39': () => ({ state: 'exited' }) },
      api: () => ({}),
      login: { ok: true },
      log: 'ORA-00845: MEMORY_TARGET not supported'
    });
    const res = await w.service.start({ name: '39' });
    expect(res.failed).toBe('oracle-39');
    expect(res.error).toContain('ORA-00845');
  });

  it('login recusado: WTA no ar, WSH não sobe e explica', async () => {
    const w = build({
      state: { 'oracle-39': up(), 'wta-39': up(), 'wsh-39': () => ({ state: 'exited' }) },
      api: () => ({ root: 200, api: 401 }),
      login: { ok: false, error: 'HTTP 401: Usuário ou senha inválidos' }
    });
    const res = await w.service.start({ name: '39' });
    expect(res.success).toBe(true);
    expect(res.notes.join(' ')).toContain('Usuário ou senha inválidos');
    expect(w.commands.some((x) => x.includes('docker start wsh-39'))).toBe(false);
  });

  it('API do WinThor que não sobe no prazo: sem WSH, com o aviso do /instalador', async () => {
    const w = build({
      state: { 'oracle-39': up(), 'wta-39': up(), 'wsh-39': () => ({ state: 'exited' }) },
      api: () => ({ root: 200, api: 404 }),
      login: { ok: true }
    });
    const res = await w.service.start({ name: '39' });
    expect(res.success).toBe(true);
    expect(res.notes.join(' ')).toContain('/instalador');
    expect(w.commands.some((x) => x.includes('docker start wsh-39'))).toBe(false);
  });

  describe('impasse na subida do WTA', () => {
    const states = { 'oracle-39': up(), 'wta-39': up(), 'wsh-39': (s: number | undefined) => ({ state: s === undefined ? 'exited' : 'running' }) };

    it('reinicia sozinho e segue até o WSH quando a subida seguinte dá certo', async () => {
      let restarted = false;
      const w = build({
        state: states,
        api: () => ({ root: 200, api: restarted ? 401 : 404 }),
        login: { ok: true },
        threads: () => {
          restarted = true;
          return LOCKED;
        }
      });
      const res = await w.service.start({ name: '39' }, w.onProgress);
      expect(res).toMatchObject({ success: true, started: ['wsh-39'] });
      expect(restartsOf(w)).toBe(1);
      expect(res.notes.join(' ')).toContain('reiniciou 1 vez');
      expect(w.progress.some((p) => p.message?.includes('reiniciando (1 de 2)'))).toBe(true);
    });

    it('para depois de 2 reinícios e diz por quê, sem ligar o WSH', async () => {
      const w = build({ state: states, api: () => ({ root: 200, api: 404 }), login: { ok: true }, threads: () => LOCKED });
      const res = await w.service.start({ name: '39' });
      expect(restartsOf(w)).toBe(2);
      expect(res.notes[0]).toContain('já reiniciou o wta-39 2 vezes');
      expect(res.started).toEqual([]);
    });

    it('raiz que demora 8 min ainda dá tempo de ver o impasse e reiniciar', async () => {
      const w = build({ state: states, api: (t) => (t < 480 ? {} : { root: 200, api: 404 }), login: { ok: true }, threads: (n) => (n === 0 ? LOCKED : '') });
      await w.service.start({ name: '39' });
      expect(restartsOf(w)).toBe(1);
    });

    it('login fora sem impasse não reinicia', async () => {
      const w = build({ state: states, api: () => ({ root: 200, api: 404 }), login: { ok: true } });
      await w.service.start({ name: '39' });
      expect(restartsOf(w)).toBe(0);
    });
  });

  it('WTA que nunca responde é falha', async () => {
    const w = build({
      state: { 'oracle-39': up(), 'wta-39': up() },
      api: () => ({}),
      login: { ok: true }
    });
    const res = await w.service.start({ name: '39' });
    expect(res.success).toBe(false);
    expect(res.failed).toBe('wta-39');
    expect(res.error).toContain('não respondeu');
  });

  it('sem credenciais do WTA, o WSH sobe com o aviso', async () => {
    const w = build({
      state: { 'oracle-39': up(), 'wta-39': up(), 'wsh-39': (s) => (s === undefined ? { state: 'exited' } : { state: 'running' }) },
      api: () => ({ root: 200, api: 401 }),
      login: { ok: false, needsCredentials: true }
    });
    const res = await w.service.start({ name: '39' });
    expect(res.success).toBe(true);
    expect(res.started).toEqual(['wsh-39']);
    expect(res.notes.join(' ')).toContain('não conferiu');
  });

  it('WSH que reinicia em loop vira falha e aponta a versão exigida', async () => {
    const w = build({
      state: {
        'oracle-39': up(),
        'wta-39': up(),
        'wsh-39': (s) => (s === undefined ? { state: 'exited' } : { state: 'running', restarts: Math.floor(s / 10) })
      },
      api: () => ({ root: 200, api: 401 }),
      login: { ok: true },
      log: 'Versão exigida 1.40.2.1, instalada 1.40.0.1'
    });
    const res = await w.service.start({ name: '39' });
    expect(res.success).toBe(false);
    expect(res.failed).toBe('wsh-39');
    expect(res.error).toContain('versão mínima');
  });

  it('Docker travado ao iniciar vira falha do container, não trava a tela', async () => {
    const w = build({ state: { 'oracle-39': () => ({ state: 'exited' }), 'wta-39': () => ({ state: 'exited' }) }, api: () => ({}), login: { ok: true }, dockerError: 'timeout' });
    const res = await w.service.start({ name: '39' });
    expect(res.success).toBe(false);
    expect(res.failed).toBe('oracle-39');
    expect(res.error).toContain('Falha ao subir oracle-39');
  });

  it('ambiente sem Oracle próprio sobe só WTA e WSH', async () => {
    const semBanco: InfrEnvironment = { name: '39', wta: c('wta-39'), wsh: c('wsh-39') };
    const w = build({ state: { 'wta-39': up(), 'wsh-39': (s) => (s === undefined ? { state: 'exited' } : { state: 'running' }) }, api: () => ({ root: 200, api: 401 }), login: { ok: true } }, semBanco);
    const res = await w.service.start({ name: '39' });
    expect(res.success).toBe(true);
    expect(w.commands.some((x) => x.includes('oracle-39'))).toBe(false);
  });

  it('recusa nome inválido e ambiente que não existe, sem tocar no Docker', async () => {
    const w = build({ state: {}, api: () => ({}), login: { ok: true } });
    expect((await w.service.start({ name: 'a;b' })).success).toBe(false);
    expect((await w.service.start({ name: 'outro' })).error).toContain('wta-outro');
    expect(w.commands).toEqual([]);
  });

  describe('pré-checagem do WTA e captura do log da subida', () => {
    const states = { 'oracle-39': up(), 'wta-39': () => ({ state: 'exited' }), 'wsh-39': up() };
    const world = (extra: Partial<World>): World => ({ state: states, api: () => ({ root: 200, api: 401 }), login: { ok: true }, ...extra });
    const VARS_OK = '@@env\nDB_USER definida\nDB_PASSWORD definida\nDB_HOST definida\nVALUE DB_HOST oracle-39\n@@resolve\nok\n@@listener\nskip\n@@fim\n';

    it('variável do banco vazia: não liga o WTA e diz qual', async () => {
      const w = build(world({ preflight: '@@env\nDB_USER vazia\nDB_PASSWORD vazia\nDB_HOST definida\n@@resolve\nskip\n@@listener\nskip\n' }));
      const res = await w.service.start({ name: '39' });
      expect(res).toMatchObject({ success: false, failed: 'wta-39' });
      expect(res.error).toContain('DB_USER, DB_PASSWORD');
      expect(res.error).toContain('código 1');
      expect(w.commands.some((x) => x.includes('docker start wta-39'))).toBe(false);
    });

    it('host que não resolve vira aviso e o WTA sobe', async () => {
      const w = build(world({ preflight: VARS_OK.replace('@@resolve\nok', '@@resolve\nfail') }));
      const res = await w.service.start({ name: '39' });
      expect(res.success).toBe(true);
      expect(res.notes.join(' ')).toContain('DB_HOST não resolve');
      expect(w.commands.some((x) => x.includes('docker start wta-39'))).toBe(true);
    });

    it('leitura vazia da pré-checagem não impede a subida', async () => {
      const w = build(world({ preflight: '' }));
      const res = await w.service.start({ name: '39' });
      expect(res.success).toBe(true);
      expect(res.notes).toEqual([]);
    });

    it('WTA que já está no ar não passa pela pré-checagem', async () => {
      const w = build({ state: { 'oracle-39': up(), 'wta-39': up(), 'wsh-39': up() }, api: () => ({ root: 200, api: 401 }), login: { ok: true }, preflight: '@@env\nDB_USER vazia\n' });
      expect((await w.service.start({ name: '39' })).success).toBe(true);
    });

    it('grava a subida: observa só o que o Hub liga e devolve o arquivo, na falha também', async () => {
      const watched: string[] = [];
      let finished = 0;
      const session = {
        watch: (n: string) => watched.push(n),
        finish: async () => {
          finished++;
          return { path: 'C:/dados/infr-captures/subida-39.log', lines: 12, filtered: 3400, truncated: false };
        }
      } as unknown as NonNullable<ReturnType<NonNullable<StartEnvDeps['capture']>>>;
      const ok = build(world({ preflight: VARS_OK, capture: () => session }));
      const res = await ok.service.start({ name: '39' });
      expect(watched).toEqual(['wta-39']);
      expect(res.capture).toMatchObject({ path: 'C:/dados/infr-captures/subida-39.log', filtered: 3400 });

      const bad = build(world({ preflight: '@@env\nDB_USER vazia\n', capture: () => session }));
      const failed = await bad.service.start({ name: '39' });
      expect(failed.success).toBe(false);
      expect(failed.error).toContain('Log da subida: C:/dados/infr-captures/subida-39.log');
      expect(failed.error).toContain('3400 linhas DEBUG/TRACE de fora');
      expect(finished).toBe(2);
    });
  });
});
