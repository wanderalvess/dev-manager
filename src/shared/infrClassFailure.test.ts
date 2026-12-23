import { describe, expect, it } from 'vitest';
import { classFailure } from './infrClassFailure';
import { parseEnvCheckOutput, summarizeEnvCheck, type InfrContainerCheck } from './infrEnvCheck';
import { postChecks } from './infrPostCheck';

const START = '2026-12-23T01:28:50Z';
const MISSING = '2026-12-23T01:36:37.899Z Caused by: java.lang.ClassNotFoundException: br.com.x.jwt.TokenKeyProvider not found by winthor-autenticacao [268]';
const FAILED = '2026-12-23T01:36:37.913Z 2026-12-22T22:36:37,900 | SYSTEM | ERROR | Executor | Unable to create application context for [winthor-autenticacao], unsatisfied dependencies: none';
const TIMEOUT = "2026-12-23T01:37:00Z ApplicationContextException: Application context initialization for 'winthor-varejo-service' has timed out waiting for (x)";
const NOW = new Date('2026-12-23T02:00:00Z');
const c = (role: InfrContainerCheck['role'], extra: Partial<InfrContainerCheck> = {}): InfrContainerCheck => ({
  role, container: `${role}-local`, exists: true, state: 'running', startedAt: START, ports: [], logTail: [], ...extra
});

describe('bundle do WTA sem a classe de outro módulo', () => {
  it('reconhece a classe e o bundle, só com o contexto dele falhando e na subida atual', () => {
    expect(classFailure(c('wta', { classErrors: [MISSING, FAILED] }))).toMatchObject({ bundle: 'winthor-autenticacao', missingClass: 'br.com.x.jwt.TokenKeyProvider', detail: expect.stringContaining('bundle:list | grep winthor-autenticacao') });
    expect(classFailure(c('wta', { classErrors: [MISSING] }))).toBeUndefined();
    expect(classFailure(c('wta', { classErrors: [MISSING, FAILED.replace('[winthor-autenticacao]', '[outro]')] }))).toBeUndefined();
    expect(classFailure(c('wta', { startedAt: '2026-12-23T01:50:00Z', classErrors: [MISSING, FAILED] }))).toBeUndefined();
    expect(classFailure(c('wta'))).toBeUndefined();
  });

  it('entra como observação: o título e o botão de reiniciar continuam', () => {
    const cs = [c('oracle'), c('wta', { stuck: [TIMEOUT], classErrors: [MISSING, FAILED] })];
    const http = { url: 'http://localhost:8038/', status: 200 };
    const s = summarizeEnvCheck(cs, http);
    expect(s.title).toBe('O WTA não termina de subir');
    expect(s.detail).toContain('winthor-varejo-service');
    expect(s.detail).toContain('TokenKeyProvider');
    const items = postChecks(cs, http, { url: 'http://localhost:8038/login', status: 404 }, NOW);
    for (const id of ['karaf', 'login']) {
      const item = items.find((i) => i.id === id);
      expect(item).toMatchObject({ status: 'fail', fix: { role: 'wta', action: 'restart' } });
    }
    expect(items.find((i) => i.id === 'karaf')?.detail).toContain('TokenKeyProvider');
  });

  it('lê a seção @@cls sem misturar com as vizinhas', () => {
    const out = ['@@c wta-local', `running||0|${START}|img`, '@@db', 'ORA-12514', '@@cls', MISSING, FAILED, '@@entry', '[OK] y'].join('\n');
    expect(parseEnvCheckOutput(out, 'local').find((x) => x.role === 'wta')).toMatchObject({ dbErrors: ['ORA-12514'], classErrors: [MISSING, FAILED], entryLines: ['[OK] y'] });
  });
});
