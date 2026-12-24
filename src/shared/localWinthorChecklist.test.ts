import { describe, expect, it } from 'vitest';
import type { LocalWinthorStatus } from './localWinthorEnv';
import { buildLocalChecklist, localChecklistSummary } from './localWinthorChecklist';
import { SETUP_SECTIONS } from '../renderer/src/components/help/guides/winthorSetupGuideData';

const full = (): LocalWinthorStatus => ({
  supported: true,
  oracle: { service: { name: 'OracleServiceORCL', state: 'RUNNING' }, listener: { name: 'XTNSListener', state: 'RUNNING' }, sid: 'ORCL', tnsnamesPath: 'C:\\oracle\\tnsnames.ora', tnsnamesFound: true },
  wta: { service: { name: 'WinThor', state: 'RUNNING' }, root: 'C:\\pcsist\\produtos\\winthor', httpPort: 8181, sshPort: 8101, httpOpen: true },
  wsh: { service: { name: 'winthor-integracao-core', state: 'RUNNING' }, root: 'C:\\pcsist\\produtos\\winthor-integracao-core', dbUrl: 'jdbc:oracle:thin:@localhost:1521:ORCL' }
});
const item = (status: LocalWinthorStatus, id: string) => buildLocalChecklist(status).flatMap((g) => g.items).find((i) => i.id === id);

describe('buildLocalChecklist', () => {
  it('tudo instalado e rodando: nada a fazer', () => {
    const summary = localChecklistSummary(buildLocalChecklist(full()));
    expect(summary).toMatchObject({ fail: 0, warn: 0 });
    expect(summary.text).toBe('Banco, WTA e WSH instalados e em execução.');
  });

  it('máquina sem nada: três faltas, com o download do WTA e do WSH', () => {
    const groups = buildLocalChecklist({ supported: true, oracle: {}, wta: { httpOpen: false }, wsh: {} });
    expect(localChecklistSummary(groups).fail).toBe(3);
    expect(item({ supported: true, oracle: {}, wta: { httpOpen: false }, wsh: {} }, 'wta-service')?.action?.id).toBe('open-downloads');
    expect(item({ supported: true, oracle: {}, wta: { httpOpen: false }, wsh: {} }, 'oracle-service')?.action).toBeUndefined();
  });

  it('serviço parado é atenção, não falta', () => {
    const s = full();
    s.wsh.service = { name: 'winthor-integracao-core', state: 'STOPPED' };
    expect(item(s, 'wsh-service')?.state).toBe('warn');
  });

  it('tnsnames não informado é só informação', () => {
    const s = full();
    s.oracle.tnsnamesPath = undefined;
    expect(item(s, 'tnsnames')?.state).toBe('info');
  });

  it('WinThor desktop: sem leitura é informação; faltando, incompleto e pronto são respostas diferentes', () => {
    const ready = { menu: true, lib: true, ini: true, oracleClient: 'found' as const, startRunning: true, activatedAt: '2026-12-24' };
    const desktop = (over: Partial<typeof ready> | undefined) => buildLocalChecklist(full(), over && { ...ready, ...over }).find((g) => g.id === 'desktop')!.items;
    expect(desktop(undefined).map((i) => i.state)).toEqual(['info']);
    expect(desktop({}).map((i) => i.state)).toEqual(['ok', 'ok', 'ok']);
    expect(desktop({ menu: false, lib: false, ini: false })).toMatchObject([{ state: 'warn', title: 'WinThor não está em C:\\Winthor' }]);
    expect(desktop({ lib: false })[0]).toMatchObject({ title: 'WinThor incompleto', detail: expect.stringContaining('Prod\\Lib') });
  });

  it('avisa do WTA respondendo fora do serviço', () => {
    const s = full();
    s.wta.service = { name: 'WinThor', state: 'STOPPED' };
    expect(item(s, 'wta-outside')?.state).toBe('warn');
  });

  it('avisa do WSH ligado sem o WTA', () => {
    const s = full();
    s.wta = { service: { name: 'WinThor', state: 'STOPPED' }, root: 'x', httpPort: 8181, httpOpen: false };
    expect(item(s, 'wsh-no-wta')?.state).toBe('warn');
  });

  it('WSH com a URL do banco mas ninguém atendendo nela vira aviso; sem conferir continua ok', () => {
    const s = full();
    s.wsh.dbReachable = false;
    expect(item(s, 'wsh-db')).toMatchObject({ state: 'warn', title: 'O banco da conexão do WSH não responde' });
    s.wsh.dbReachable = true;
    expect(item(s, 'wsh-db')?.state).toBe('ok');
    s.wsh.dbReachable = undefined;
    expect(item(s, 'wsh-db')?.state).toBe('ok');
  });

  it('WSH sem URL do banco no dbConfig', () => {
    const s = full();
    s.wsh.dbUrl = undefined;
    expect(item(s, 'wsh-db')?.state).toBe('warn');
  });
});

describe('banco fora do Windows, mensageria e rotina 801', () => {
  const semOracle = (reachable: boolean): LocalWinthorStatus => ({ ...full(), oracle: { external: { host: 'localhost', port: 1538, from: 'WTA', reachable } } });

  it('banco em container que responde conta como banco: nada falta', () => {
    expect(item(semOracle(true), 'oracle-external')?.state).toBe('ok');
    expect(item(semOracle(true), 'oracle-service')).toBeUndefined();
    expect(localChecklistSummary(buildLocalChecklist(semOracle(true))).fail).toBe(0);
  });

  it('banco externo sem resposta é atenção, com o endereço', () => {
    expect(item(semOracle(false), 'oracle-external')).toMatchObject({ state: 'warn', title: 'O banco em localhost:1538 não responde' });
  });

  it('Artemis parado é atenção; sem o serviço não aparece', () => {
    const s = full();
    expect(item(s, 'wta-artemis')).toBeUndefined();
    s.wta.artemis = { name: 'artemis-service', state: 'STOPPED' };
    expect(item(s, 'wta-artemis')?.state).toBe('warn');
  });

  it('rotina 801: achados, faltando e sem dar para conferir são três respostas diferentes', () => {
    const s = full();
    expect(item(s, 'wsh-services-801')?.state).toBe('info');
    s.wta.routineServices = [{ name: 'a', versions: ['1.0.0', '1.2.0'] }, { name: 'b', versions: [] }];
    expect(item(s, 'wsh-services-801')).toMatchObject({ state: 'warn', title: 'Rotina 801: não achei b' });
    s.wta.routineServices[1].versions = ['2.0.0'];
    expect(item(s, 'wsh-services-801')).toMatchObject({ state: 'ok', detail: 'a 1.2.0 · b 2.0.0' });
  });

  it('toda etapa e todo item com guia apontam para uma seção que existe', () => {
    const ids = new Set(SETUP_SECTIONS.map((s) => s.id));
    const groups = buildLocalChecklist(full());
    for (const g of groups) {
      expect(ids).toContain(g.manual);
      for (const i of g.items) if (i.manual) expect(ids).toContain(i.manual);
    }
  });
});

describe('configuração inicial do WTA e instalação pela 801', () => {
  const wta = (over: Partial<LocalWinthorStatus['wta']>): LocalWinthorStatus => ({ ...full(), wta: { ...full().wta, httpOpen: true, ...over } });

  it('login: respondendo, conferindo, sem responder e WTA desligado', () => {
    expect(item(wta({ loginReady: true }), 'wta-setup')?.state).toBe('ok');
    expect(item(wta({}), 'wta-setup')?.state).toBe('info');
    expect(item(wta({ loginReady: false }), 'wta-setup')).toMatchObject({ state: 'warn', action: { id: 'open-wta-setup' } });
    expect(item(wta({ httpOpen: false }), 'wta-setup')?.action).toBeUndefined();
  });

  it('só oferece instalar pela 801 com o login de pé, já procurando o serviço que falta', () => {
    const routineServices = [
      { name: 'winthor-integracao-2650', versions: [] },
      { name: 'winthor-integracao-config', versions: ['1.0.0'] },
      { name: 'winthor-integracao-2660', versions: [], optional: true }
    ];
    expect(item(wta({ loginReady: false, routineServices }), 'wsh-services-801')?.action).toBeUndefined();
    const ready = wta({ loginReady: true, routineServices });
    expect(item(ready, 'wsh-services-801')?.action).toMatchObject({ id: 'open-801', value: 'winthor-integracao-2650' });
    expect(item(ready, 'wsh-services-801-winthor-integracao-2660')).toMatchObject({ state: 'info', action: { value: 'winthor-integracao-2660' } });
  });
});

describe('certificado no Java do WSH', () => {
  const cacerts = 'C:\\jre\\lib\\security\\cacerts';
  const withCert = (certificate: LocalWinthorStatus['wsh']['certificate']) => item({ ...full(), wsh: { ...full().wsh, certificate } }, 'after-cert');

  it('achado, vencido, faltando e sem dar para conferir', () => {
    expect(withCert({ cacerts, found: true, alias: 'zeus' })?.state).toBe('ok');
    expect(withCert(undefined)?.state).toBe('info');
    const missing = withCert({ cacerts, keytool: 'C:\\jre\\bin\\keytool.exe', found: false });
    expect(missing?.state).toBe('warn');
    expect(missing?.command).toContain(`-keystore "${cacerts}"`);
    const expired = withCert({ cacerts, keytool: 'k', found: true, alias: 'sp01-zeus-ca', expired: true });
    expect(expired?.title).toContain('venceu');
    expect(expired?.command).toContain('-alias sp01-zeus-ca-novo');
  });
});
