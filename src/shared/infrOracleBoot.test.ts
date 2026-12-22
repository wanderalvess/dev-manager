import { describe, expect, it } from 'vitest';
import { parseEnvCheckOutput, summarizeEnvCheck, type InfrContainerCheck } from './infrEnvCheck';
import { oracleBootFailure } from './infrOracleBoot';
import { postChecks, refineSummary } from './infrPostCheck';

const START = '2026-11-04T01:50:27Z';
const TIMEOUT = "2026-11-04T01:59:19Z ApplicationContextException: Application context initialization for 'ferramenta-acesso' has timed out waiting for (x)";
const ORA_12514 = '2026-11-04T01:51:05Z ORA-12514, TNS:listener does not currently know of service requested in connect descriptor';
const REFUSED = '2026-11-04T01:51:05Z java.sql.SQLRecoverableException: Erro de ES: The Network Adapter could not establish the connection';
const LOGIN = '2026-11-04T01:51:05Z java.sql.SQLException: ORA-01017: invalid username/password; logon denied';

const c = (role: InfrContainerCheck['role'], extra: Partial<InfrContainerCheck> = {}): InfrContainerCheck => ({
  role, container: `${role}-local`, exists: true, state: 'running', startedAt: START, ports: [], logTail: [], ...extra
});
const wta = (dbErrors: string[], extra: Partial<InfrContainerCheck> = {}) => c('wta', { stuck: [TIMEOUT], dbErrors, ...extra });
const http = { url: 'http://localhost:8080/', status: 200 };
const NOW = new Date('2026-11-04T02:30:00Z');

describe('erro do Oracle na subida do WTA', () => {
  it('serviço ainda não registrado e conexão recusada são "subiu antes"; senha e host errados, não', () => {
    expect(oracleBootFailure(wta([ORA_12514]))).toMatchObject({ kind: 'opening', line: expect.stringMatching(/^ORA-12514/) });
    expect(oracleBootFailure(wta([REFUSED]))?.kind).toBe('opening');
    expect(oracleBootFailure(wta([LOGIN]))?.kind).toBe('login');
    expect(oracleBootFailure(wta(['2026-11-04T01:51:05Z IO Error: Unknown host specified']))?.kind).toBe('host');
    expect(oracleBootFailure(wta([]))).toBeUndefined();
  });

  it('só vale na subida atual e antes de os bundles estourarem', () => {
    expect(oracleBootFailure(wta([ORA_12514], { startedAt: '2026-11-04T01:55:00Z' }))).toBeUndefined();
    expect(oracleBootFailure(wta([ORA_12514.replace('01:51:05', '09:00:00')]))).toBeUndefined();
  });

  it('resumo e lista dão a mesma causa; com senha errada não há botão de reiniciar', () => {
    const run = (line: string) => {
      const cs = [c('oracle', { health: 'healthy' }), wta([line])];
      const items = postChecks(cs, http, undefined, NOW);
      return { s: refineSummary(summarizeEnvCheck(cs, http), items), karaf: items.find((i) => i.id === 'karaf') };
    };
    const abrindo = run(ORA_12514);
    expect(abrindo.s.title).toBe('O WTA subiu antes do Oracle aceitar conexões');
    expect(abrindo.s.detail).toContain('ferramenta-acesso');
    expect(abrindo.karaf?.detail).toContain('ORA-12514');
    expect(abrindo.karaf?.fix).toMatchObject({ role: 'wta', action: 'restart' });
    const senha = run(LOGIN);
    expect(senha.s.title).toBe('O Oracle recusou o usuário do WTA');
    expect(senha.karaf?.detail).toContain('não resolve');
    expect(senha.karaf?.fix).toBeUndefined();
  });

  it('banco ligado depois do WTA: o resumo mantém os horários dos dois', () => {
    const cs = [c('oracle', { startedAt: '2026-11-04T02:10:00Z' }), wta([REFUSED])];
    const s = refineSummary(summarizeEnvCheck(cs, http), postChecks(cs, http, undefined, NOW));
    expect(s.title).toBe('O WTA subiu antes do Oracle aceitar conexões');
    expect(s.detail).toContain('e o banco só às');
  });

  it('erro sem bundle travado não derruba o ambiente, e a seção @@db é lida à parte', () => {
    expect(summarizeEnvCheck([c('oracle'), c('wta', { dbErrors: [ORA_12514] })], http).status).toBe('ok');
    const out = ['@@c wta-local', `running||0|${START}|img`, '@@logs', 'x', '@@stuck', TIMEOUT, '@@db', ORA_12514, '@@entry', '[OK] y'].join('\n');
    const parsed = parseEnvCheckOutput(out, 'local').find((x) => x.role === 'wta');
    expect(parsed).toMatchObject({ stuck: [TIMEOUT], dbErrors: [ORA_12514], entryLines: ['[OK] y'] });
  });
});
