import { describe, expect, it } from 'vitest';
import type { LocalWinthorStatus } from '../../../shared/localWinthorEnv';
import { computeLocalWinthorGuide, localStackTopology } from './localWinthorTopology';

const svc = (name: string, state: 'RUNNING' | 'STOPPED') => ({ name, state });
const status = (over: Partial<LocalWinthorStatus> = {}): LocalWinthorStatus => ({
  supported: true,
  oracle: { service: svc('OracleServiceORCL', 'RUNNING'), listener: svc('OracleOraDb11g_home1_32bitTNSListener', 'RUNNING'), sid: 'ORCL' },
  wta: { service: svc('WinThor', 'RUNNING'), httpPort: 8181, httpOpen: true },
  wsh: { service: svc('winthor-integracao-core', 'RUNNING') },
  ...over
});

describe('localStackTopology', () => {
  it('tudo rodando: ambiente completo, sem container', () => {
    const t = localStackTopology(status());
    expect(t.isStackComplete).toBe(true);
    expect(t.wta.port).toBe('8181');
    expect(t.oracle.container).toBeNull();
  });

  it('banco com listener parado não conta como no ar', () => {
    const t = localStackTopology(status({ oracle: { service: svc('OracleServiceORCL', 'RUNNING'), listener: svc('XTNSListener', 'STOPPED') } }));
    expect(t.oracle.running).toBe(false);
    expect(t.oracle.hint).toContain('Listener parado');
    expect(t.hasMissingDependency).toBe(true);
  });

  it('WTA com serviço parado e porta respondendo: no ar pelo karaf.bat', () => {
    const t = localStackTopology(status({ wta: { service: svc('WinThor', 'STOPPED'), httpPort: 8181, httpOpen: true } }));
    expect(t.wta.running).toBe(true);
    expect(t.wta.hint).toContain('karaf.bat');
  });

  it('sem nada instalado', () => {
    const t = localStackTopology({ supported: true, oracle: {}, wta: { httpOpen: false }, wsh: {} });
    expect([t.oracle.exists, t.wta.exists, t.wsh.exists]).toEqual([false, false, false]);
    expect(t.oracle.absentLabel).toBe('NÃO INSTALADO');
  });

  it('ainda sem leitura não quebra', () => {
    expect(localStackTopology(null).isStackComplete).toBe(false);
  });
});

describe('computeLocalWinthorGuide', () => {
  it('no ar oferece abrir o portal', () => {
    const g = computeLocalWinthorGuide(status());
    expect(g.status).toBe('running');
    expect(g.primary?.id).toBe('open-portal');
    expect(g.secondary.map((a) => a.id)).toEqual(['stop-stack']);
  });

  it('parado oferece subir tudo ou só o banco (WTA pelo karaf.bat)', () => {
    const g = computeLocalWinthorGuide(status({ wta: { service: svc('WinThor', 'STOPPED'), httpOpen: false }, wsh: { service: svc('winthor-integracao-core', 'STOPPED') } }));
    expect(g.status).toBe('partial');
    expect(g.title).toBe('Parado: o WTA e o WSH');
    expect(g.primary?.id).toBe('start-stack');
    expect(g.secondary.map((a) => a.id)).toEqual(['start-local-db']);
  });

  it('nada instalado aponta os instaladores', () => {
    const g = computeLocalWinthorGuide({ supported: true, oracle: {}, wta: { httpOpen: false }, wsh: {} });
    expect(g.status).toBe('not-created');
  });

  it('durante a sequência não oferece ação', () => {
    const g = computeLocalWinthorGuide(status(), undefined, true);
    expect(g.status).toBe('starting');
    expect(g.primary).toBeUndefined();
  });

  it('fora do Windows avisa', () => {
    expect(computeLocalWinthorGuide({ supported: false, oracle: {}, wta: { httpOpen: false }, wsh: {} }).status).toBe('wrong-runtime');
  });
});

describe('banco fora dos serviços do Windows (container ou outro servidor)', () => {
  const external = (reachable: boolean) => status({ oracle: { external: { host: 'localhost', port: 1538, from: 'WTA', reachable } } });

  it('respondendo, o ambiente local chega a "no ar" e o cartão mostra o endereço', () => {
    const t = localStackTopology(external(true));
    expect(t.isStackComplete).toBe(true);
    expect(t.oracle).toMatchObject({ name: 'localhost:1538', port: '1538', exists: true, external: true });
    expect(computeLocalWinthorGuide(external(true)).status).toBe('running');
  });

  it('sem resposta, o próximo passo é o banco, não subir o WTA', () => {
    const g = computeLocalWinthorGuide(external(false));
    expect(g.title).toBe('O banco em localhost:1538 não responde');
    expect(g.primary?.id).not.toBe('start-stack');
  });
});

describe('WTA com a porta aberta e o login fora', () => {
  it('não diz "no ar": leva ao assistente', () => {
    const s = status();
    expect(computeLocalWinthorGuide(s).status).toBe('running');
    const g = computeLocalWinthorGuide({ ...s, wta: { ...s.wta, loginReady: false } });
    expect(g).toMatchObject({ status: 'partial', primary: { id: 'create' } });
  });

  it('com o WSH parado, fala do login antes de sugerir ligar o WSH', () => {
    const s = status();
    const g = computeLocalWinthorGuide({ ...s, wta: { ...s.wta, loginReady: false }, wsh: { service: { name: 'winthor-integracao-core', state: 'STOPPED' } } });
    expect(g.title).toContain('login');
    expect(g.detail).toContain('Ligue o WSH só depois');
  });
});
