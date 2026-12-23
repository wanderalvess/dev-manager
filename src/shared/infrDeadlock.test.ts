import { describe, expect, it } from 'vitest';
import { deadlockProbeScript, describeDeadlock, parseDeadlock } from './infrDeadlock';
import { summarizeEnvCheck, type InfrContainerCheck } from './infrEnvCheck';
import { postChecks } from './infrPostCheck';

/** Trecho do jstack de um WTA real travado, já filtrado pelo roteiro */
const DUMP = [
  'Found one Java-level deadlock:',
  '"pool-29-thread-1":',
  '"paxweb-extender-1-thread-1":',
  'Java stack information for the threads listed above:',
  '"pool-29-thread-1":',
  '\tat br.com.pcsist.winthor.core.data.DaoTemplate.queryFileObject(DaoTemplate.java:148)',
  '\tat br.com.pcsist.winthor.ferramenta.servidor.domain.telemetria.TelemetriaService.autalizarInformacoes(TelemetriaService.java:38)',
  '"paxweb-extender-1-thread-1":'
].join('\n');

const START = '2026-12-23T05:05:00Z';
const c = (role: InfrContainerCheck['role'], extra: Partial<InfrContainerCheck> = {}): InfrContainerCheck => ({
  role, container: `${role}-local`, exists: true, state: 'running', startedAt: START, ports: [], logTail: [], ...extra
});

describe('impasse na subida do WTA', () => {
  it('lê as threads e os módulos; sem o aviso da JVM não há impasse', () => {
    expect(parseDeadlock(DUMP)).toEqual({ threads: ['pool-29-thread-1', 'paxweb-extender-1-thread-1'], modules: ['core.data', 'ferramenta.servidor'] });
    expect(parseDeadlock('')).toBeUndefined();
    expect(parseDeadlock('"pool-29-thread-1":\n\tat br.com.pcsist.winthor.core.data.X.y(X.java:1)')).toBeUndefined();
    expect(describeDeadlock(parseDeadlock(DUMP)!)).toContain('pool-29-thread-1 e paxweb-extender-1-thread-1');
  });

  it('o roteiro só lê: jps e jstack no container pedido', () => {
    const s = deadlockProbeScript('wta-local');
    expect(s).toContain("c='wta-local'");
    expect(s).not.toMatch(/docker (restart|stop|start|kill|rm)/);
  });

  it('login respondendo com módulo atrasado no log: no ar com aviso, sem mandar reiniciar', () => {
    const late = "2026-12-23T05:06:00Z ApplicationContextException: Application context initialization for 'winthor-varejo-service' has timed out waiting for (x)";
    const cs = [c('oracle'), c('wta', { stuck: [late] })];
    const http = { url: 'http://localhost:8038/', status: 200 };
    const login = { url: 'http://localhost:8038/login', status: 401 };
    expect(summarizeEnvCheck(cs, http, undefined, login).status).not.toBe('fail');
    const items = postChecks(cs, http, login, new Date('2026-12-23T05:30:00Z'));
    const karaf = items.find((i) => i.id === 'karaf');
    expect(karaf).toMatchObject({ status: 'warn', detail: expect.stringContaining('winthor-varejo-service') });
    expect(karaf?.fix).toBeUndefined();
    expect(items.some((i) => i.status === 'fail')).toBe(false);
  });

  it('é a causa no resumo e na conferência, mesmo antes dos 10 minutos, com o botão de reiniciar', () => {
    const cs = [c('oracle'), c('wta', { deadlock: parseDeadlock(DUMP) })];
    const http = { url: 'http://localhost:8038/', status: 200 };
    expect(summarizeEnvCheck(cs, http)).toMatchObject({ status: 'fail', title: 'O WTA travou na subida' });
    const items = postChecks(cs, http, { url: 'http://localhost:8038/login', status: 404 }, new Date('2026-12-23T05:09:00Z'));
    for (const id of ['karaf', 'login']) expect(items.find((i) => i.id === id)).toMatchObject({ status: 'fail', fix: { role: 'wta', action: 'restart' } });
  });
});
