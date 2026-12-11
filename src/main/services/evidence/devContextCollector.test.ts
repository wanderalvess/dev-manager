import { describe, expect, it } from 'vitest';
import { DevContextCollector, type DevContextDeps } from './devContextCollector';
import type { EvidenceSession } from '../../../shared/evidenceTypes';
import type { OracleCaptureState } from '../../../shared/types';

const session = {
  id: 's',
  steps: [
    { id: 'a', title: 'Abrir', result: 'pending', createdAt: '2026-12-11T10:00:00' },
    { id: 'b', title: 'Gravar', result: 'pending', createdAt: '2026-12-11T10:04:00' }
  ]
} as unknown as EvidenceSession;

const capture = (statements: OracleCaptureState['statements']): OracleCaptureState => ({
  isCapturing: true,
  startedAt: null,
  intervalMs: 2000,
  pollCount: 1,
  lastPolledAt: null,
  lastError: null,
  statements,
  sessionEvents: []
});

const deps = (over: Partial<DevContextDeps> = {}): DevContextDeps => ({
  getProjectInfo: async () => ({ name: 'winthor-api', path: '/p', currentBranch: 'feature/x', branches: [], isAzure: true, uncommittedCount: 0 }),
  getCommitHistory: async () => [{ hash: 'abc1234', author: 'dev', date: '2026-12-10', message: 'Ajusta cálculo' }],
  getDatabases: () => [{ id: '1', name: 'Homolog', type: 'oracle', host: 'h', port: 1521, database: 'WTH', user: 'u', password: 'segredo' }],
  isKarafRunning: async () => true,
  getKarafLog: async () => ({ success: true, output: '2026-12-11T10:05:00,000 | ERROR | quebrou\n2026-12-11T10:05:01,000 | INFO  | ok' }),
  listOracleCaptures: () => [],
  now: () => new Date('2026-12-11T10:06:00'),
  ...over
});

describe('DevContextCollector', () => {
  it('monta o ambiente com projeto, commit, banco e Karaf, sem senha', async () => {
    const { text } = await new DevContextCollector(deps()).environment('/p');
    expect(text).toBe('Projeto: winthor-api · branch feature/x\nÚltimo commit: abc1234 Ajusta cálculo (2026-12-10)\nBanco: Homolog (oracle · WTH)\nKaraf: no ar');
    expect(text).not.toContain('segredo');
  });

  it('anexa o log do Karaf da janela do passo, contando ERROR/WARN', async () => {
    const r = await new DevContextCollector(deps()).karafLog(session, session.steps[1]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.block).toMatchObject({ kind: 'text', title: 'Log do Karaf', response: '2026-12-11T10:05:00,000 | ERROR | quebrou\n2026-12-11T10:05:01,000 | INFO  | ok' });
    expect(r.block.meta).toMatch(/^2 linhas entre .* · 1 ERROR\/WARN$/);
  });

  it('Karaf fora do ar: explica em vez de anexar', async () => {
    const r = await new DevContextCollector(deps({ isKarafRunning: async () => false })).karafLog(session, session.steps[1]);
    expect(r).toEqual({ ok: false, error: 'O Karaf está fora do ar: não há log para anexar.' });
  });

  it('SQL: sem captura ligada orienta onde ligar', () => {
    const r = new DevContextCollector(deps()).oracleSql(session, session.steps[1]);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/Statement Tracer/);
  });

  it('SQL: anexa o que a captura viu na janela', () => {
    const stmt = { sqlId: 'q1', sqlText: 'update pcpedc set x = 1', lastActiveTime: '2026-12-11 10:05:00', executions: 2 } as OracleCaptureState['statements'][number];
    const old = { ...stmt, sqlId: 'q0', lastActiveTime: '2026-12-11 09:00:00' };
    const r = new DevContextCollector(deps({ listOracleCaptures: () => [{ connectionId: '1', connectionName: 'Homolog', state: capture([stmt, old]) }] })).oracleSql(session, session.steps[1]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.block).toMatchObject({ kind: 'sql', title: 'SQL capturado do Oracle', request: '-- q1 · 2 exec.\nupdate pcpedc set x = 1;' });
    expect(r.block.meta).toMatch(/^1 instrução entre .* · Homolog$/);
  });
});
