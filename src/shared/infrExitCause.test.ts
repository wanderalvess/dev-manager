import { describe, expect, it } from 'vitest';
import type { InfrContainerCheck } from './infrEnvCheck';
import { exitCause } from './infrExitCause';

const c = (over: Partial<InfrContainerCheck>): InfrContainerCheck => ({
  role: 'wta',
  container: 'wta-x',
  exists: true,
  state: 'exited',
  ports: [],
  logTail: [],
  ...over
});
const oracle = (over: Partial<InfrContainerCheck> = {}) => c({ role: 'oracle', container: 'oracle-x', ...over });

describe('por que caiu?', () => {
  it('137 com OOMKilled: memória do WSL', () => {
    expect(exitCause(c({ exitCode: 137, oomKilled: true }))).toMatchObject({ known: true, catalogId: 11, verdict: expect.stringContaining('falta de memória') });
  });

  it('137 sem OOM e com SIGTERM: parada manual, basta ligar', () => {
    const r = exitCause(c({ exitCode: 137, oomKilled: false, logTail: ['SIGTERM received, shutting down database!'] }));
    expect(r).toMatchObject({ known: true, startFixes: true, verdict: expect.stringContaining('Parada manual') });
  });

  it('137 sem OOM e sem SIGTERM: não inventa a causa', () => {
    expect(exitCause(c({ exitCode: 137, oomKilled: false }))?.known).toBe(false);
  });

  it('1 com variável obrigatória: ambiente incompleto, com o nome da variável', () => {
    const r = exitCause(c({ exitCode: 1, entryLines: ["[ERRO] Variável obrigatória 'DB_USER' não definida no wta.env."] }));
    expect(r).toMatchObject({ known: true, catalogId: 16 });
    expect(r?.verdict).toContain('DB_USER');
  });

  it('1 com erro do tail e nível TRACE: rotação do log', () => {
    const r = exitCause(c({ exitCode: 1, logLevel: 'TRACE', entryLines: ['tail: /x/2026-12-08_winthor.3.log: cannot seek to offset 0: Bad file descriptor'] }));
    expect(r).toMatchObject({ known: true, catalogId: 14 });
    expect(r?.verdict).toContain('TRACE');
    expect(r?.next).toContain('INFO');
  });

  it('1 com erro do tail e nível desconhecido: pede para conferir o nível', () => {
    const r = exitCause(c({ exitCode: 1, logTail: ["tail: 'a.log' has been replaced;  following new file"] }));
    expect(r?.catalogId).toBe(14);
    expect(r?.verdict).toContain('não foi lido');
  });

  it('255 com o banco parado na mesma hora: reinício do Docker/WSL', () => {
    const r = exitCause(c({ exitCode: 255, finishedAt: '2026-12-08T14:01:30Z' }), oracle({ finishedAt: '2026-12-08T14:01:10Z' }));
    expect(r).toMatchObject({ known: true, startFixes: true, verdict: expect.stringContaining('Docker ou do WSL') });
  });

  it('255 com o banco parado em outra hora: causa não identificada', () => {
    expect(exitCause(c({ exitCode: 255, finishedAt: '2026-12-08T14:01:30Z' }), oracle({ finishedAt: '2026-12-08T09:00:00Z' }))?.known).toBe(false);
  });

  it('outro código: causa não identificada, com o código', () => {
    const r = exitCause(c({ exitCode: 2 }));
    expect(r).toMatchObject({ known: false, verdict: expect.stringContaining('código de saída 2') });
  });

  it('sem parada: rodando, reiniciando, inexistente ou sem código', () => {
    expect(exitCause(c({ state: 'running', exitCode: 0 }))).toBeUndefined();
    expect(exitCause(c({ state: 'restarting', exitCode: 1 }))).toBeUndefined();
    expect(exitCause(c({ exists: false }))).toBeUndefined();
    expect(exitCause(c({}))).toBeUndefined();
    expect(exitCause(undefined)).toBeUndefined();
  });
});
