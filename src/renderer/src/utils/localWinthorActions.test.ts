import { describe, expect, it } from 'vitest';
import type { LocalWinthorStatus } from '../../../shared/localWinthorEnv';
import { localRolePlan, localStartPlan, localStepDone, localStopPlan } from './localWinthorActions';

type S = 'RUNNING' | 'STOPPED';
const make = (o: { db?: S; listener?: S; wta?: S; wsh?: S; httpOpen?: boolean; login?: boolean } = {}): LocalWinthorStatus => ({
  supported: true,
  oracle: { service: { name: 'OracleServiceORCL', state: o.db ?? 'STOPPED' }, listener: { name: 'OraTNSListener', state: o.listener ?? o.db ?? 'STOPPED' }, sid: 'ORCL' },
  wta: { service: { name: 'WinThor', state: o.wta ?? 'STOPPED' }, httpPort: 8181, httpOpen: o.httpOpen ?? o.wta === 'RUNNING', loginReady: o.login },
  wsh: { service: { name: 'winthor-integracao-core', state: o.wsh ?? 'STOPPED' } }
});
const roles = (p: { steps: { role: string }[] }) => p.steps.map((s) => s.role);

describe('localStartPlan', () => {
  it('tudo parado: banco (listener antes), WTA esperando o login, WSH', () => {
    const plan = localStartPlan(make());
    expect(roles(plan)).toEqual(['oracle', 'wta', 'wsh']);
    expect(plan.steps[0].services).toEqual(['OraTNSListener', 'OracleServiceORCL']);
    expect(plan.steps[1].wait).toBe('wta-login');
  });

  it('pula o que já está no ar', () => {
    expect(roles(localStartPlan(make({ db: 'RUNNING' })))).toEqual(['wta', 'wsh']);
    expect(localStartPlan(make({ db: 'RUNNING', wta: 'RUNNING', wsh: 'RUNNING' })).steps).toEqual([]);
  });

  it('só o listener parado: liga só ele', () => {
    expect(localStartPlan(make({ db: 'RUNNING', listener: 'STOPPED', wta: 'RUNNING', wsh: 'RUNNING' })).steps[0].services).toEqual(['OraTNSListener']);
  });

  it('WTA de pé pelo karaf.bat: não liga o serviço, liga o WSH e avisa', () => {
    const plan = localStartPlan(make({ db: 'RUNNING', httpOpen: true, login: true }));
    expect(roles(plan)).toEqual(['wsh']);
    expect(plan.notes[0]).toContain('karaf.bat');
  });

  it('WTA de pé sem login: espera o login antes do WSH, sem ligar o WTA de novo', () => {
    const plan = localStartPlan(make({ db: 'RUNNING', wta: 'RUNNING', login: false }));
    expect(roles(plan)).toEqual(['wta', 'wsh']);
    expect(plan.steps[0]).toMatchObject({ services: [], wait: 'wta-login' });
    expect(localStepDone(make({ wta: 'RUNNING', login: true }), plan.steps[0], 'start')).toBe(true);
  });

  it('wtaByBat: só o banco, e diz que o WTA ficou para a pessoa', () => {
    const plan = localStartPlan(make(), { wtaByBat: true });
    expect(roles(plan)).toEqual(['oracle']);
    expect(plan.notes[0]).toContain('karaf.bat');
  });

  it('sem serviço do WTA não tenta o WSH', () => {
    const status = make({ db: 'RUNNING' });
    status.wta = { httpOpen: false };
    const plan = localStartPlan(status);
    expect(plan.steps).toEqual([]);
    expect(plan.notes[0]).toContain('WinThor');
  });
});

describe('localStopPlan', () => {
  it('para o WSH e depois o WTA; o banco fica', () => {
    expect(roles(localStopPlan(make({ db: 'RUNNING', wta: 'RUNNING', wsh: 'RUNNING' })))).toEqual(['wsh', 'wta']);
  });

  it('WTA pelo karaf.bat: não tem o que parar no serviço e avisa', () => {
    const plan = localStopPlan(make({ db: 'RUNNING', httpOpen: true }));
    expect(plan.steps).toEqual([]);
    expect(plan.notes).toHaveLength(1);
  });
});

describe('localRolePlan', () => {
  it('parar o banco: instância antes do listener', () => {
    expect(localRolePlan(make({ db: 'RUNNING' }), 'oracle', 'stop').steps[0].services).toEqual(['OracleServiceORCL', 'OraTNSListener']);
  });

  it('não liga o serviço do WTA com a porta já respondendo', () => {
    const plan = localRolePlan(make({ httpOpen: true }), 'wta', 'start');
    expect(plan.steps).toEqual([]);
    expect(plan.notes[0]).toContain('disputaria');
  });

  it('ligar o WSH sem o WTA avisa, mas liga', () => {
    const plan = localRolePlan(make({ db: 'RUNNING' }), 'wsh', 'start');
    expect(roles(plan)).toEqual(['wsh']);
    expect(plan.notes).toHaveLength(1);
  });

  it('ligar só o WSH com o login do WTA fora avisa', () => {
    expect(localRolePlan(make({ wta: 'RUNNING', login: false }), 'wsh', 'start').notes[0]).toContain('login');
    expect(localRolePlan(make({ wta: 'RUNNING', login: true }), 'wsh', 'start').notes).toEqual([]);
  });

  it('nada a fazer quando já está no estado pedido', () => {
    expect(localRolePlan(make({ wsh: 'RUNNING' }), 'wsh', 'start').steps).toEqual([]);
  });
});

describe('localStepDone', () => {
  it('WTA só termina quando o login responde: a porta abre antes', () => {
    const step = localStartPlan(make({ db: 'RUNNING' })).steps[0];
    expect(localStepDone(make({ db: 'RUNNING', wta: 'RUNNING', httpOpen: false }), step, 'start')).toBe(false);
    expect(localStepDone(make({ db: 'RUNNING', wta: 'RUNNING', login: false }), step, 'start')).toBe(false);
    expect(localStepDone(make({ db: 'RUNNING', wta: 'RUNNING', login: true }), step, 'start')).toBe(true);
  });

  it('parada termina com o serviço STOPPED', () => {
    const step = localStopPlan(make({ wsh: 'RUNNING' })).steps[0];
    expect(localStepDone(make({ wsh: 'RUNNING' }), step, 'stop')).toBe(false);
    expect(localStepDone(make(), step, 'stop')).toBe(true);
  });
});

describe('localStartPlan com o banco fora do Windows', () => {
  const external = (reachable: boolean): LocalWinthorStatus => ({ ...make(), oracle: { external: { host: 'localhost', port: 1538, from: 'WTA', reachable } } });

  it('banco respondendo: liga WTA e WSH sem reclamar do serviço do Oracle', () => {
    const plan = localStartPlan(external(true));
    expect(roles(plan)).toEqual(['wta', 'wsh']);
    expect(plan.notes).toEqual([]);
  });

  it('banco fora: não liga nada e diz qual banco', () => {
    const plan = localStartPlan(external(false));
    expect(plan.steps).toEqual([]);
    expect(plan.notes[0]).toContain('localhost:1538');
  });
});
