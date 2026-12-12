import { describe, expect, it } from 'vitest';
import type { LocalWinthorStatus } from './localWinthorEnv';
import { buildLocalChecklist, localChecklistSummary } from './localWinthorChecklist';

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
    expect(summary.text).toBe('Tudo instalado e em execução.');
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
