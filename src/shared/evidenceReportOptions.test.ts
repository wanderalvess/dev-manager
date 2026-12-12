import { describe, expect, it } from 'vitest';
import type { EvidenceSession } from './evidenceTypes';
import { applyReportOptions, buildDefaultReportOptions, selectStepsByResult } from './evidenceReportOptions';

const makeSession = (): EvidenceSession => ({
  id: 'WT-10__20260101-100000',
  task: 'WT-10',
  title: 'Relatório original',
  kind: 'qa',
  tester: 'Ana',
  environment: 'HML',
  links: [{ id: 'l1', kind: 'pr', label: 'PR #1', url: 'https://github.com/o/r/pull/1' }],
  steps: [
    {
      id: 's1',
      title: 'Primeiro passo',
      expected: 'Abrir tela',
      actual: 'Abriu',
      result: 'passed',
      screenshot: 'passo-01.png',
      marker: { x: 0.5, y: 0.5 },
      blocks: [
        { id: 'b1', kind: 'api', phase: 'single', request: 'GET /a', response: '200', createdAt: '2026-01-01T10:00:00Z' },
        { id: 'b2', kind: 'sql', phase: 'single', request: 'SELECT 1', response: '1', createdAt: '2026-01-01T10:00:01Z' }
      ],
      createdAt: '2026-01-01T10:00:00Z'
    },
    {
      id: 's2',
      title: 'Segundo passo',
      expected: 'Salvar',
      actual: 'Salvo',
      result: 'passed',
      screenshot: 'passo-02.png',
      createdAt: '2026-01-01T10:01:00Z'
    }
  ],
  videos: ['video-01.webm', 'video-02.webm'],
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:02:00Z'
});

describe('evidenceReportOptions', () => {
  it('sem opções devolve a sessão original com todas as seções habilitadas', () => {
    const session = makeSession();
    const resolved = applyReportOptions(session);
    expect(resolved.session).toBe(session);
    expect(resolved.includeMeta).toBe(true);
    expect(resolved.includeLinks).toBe(true);
    expect(resolved.includeSummary).toBe(true);
    expect(resolved.includeVideos).toBe(true);
  });

  it('reordena passos, oculta passos/prints/provas e edita textos sem mutar a sessão original', () => {
    const session = makeSession();
    const resolved = applyReportOptions(session, {
      title: 'Relatório customizado',
      includeLinks: false,
      includeSummary: false,
      includedVideos: ['video-02.webm'],
      steps: [
        { id: 's2', included: true, title: 'Passo 2 primeiro', expected: '', actual: 'Ajustado' },
        { id: 's1', included: true, includeScreenshot: false, excludedBlockIds: ['b1'] }
      ]
    });

    expect(resolved.session.title).toBe('Relatório customizado');
    expect(resolved.session.links).toEqual([]);
    expect(resolved.includeSummary).toBe(false);
    expect(resolved.session.videos).toEqual(['video-02.webm']);
    expect(resolved.session.steps.map((s) => s.id)).toEqual(['s2', 's1']);
    expect(resolved.session.steps[0]).toMatchObject({ title: 'Passo 2 primeiro', expected: undefined, actual: 'Ajustado' });
    expect(resolved.session.steps[1].screenshot).toBeUndefined();
    expect(resolved.session.steps[1].marker).toBeUndefined();
    expect(resolved.session.steps[1].blocks?.map((b) => b.id)).toEqual(['b2']);

    // Original intacta
    expect(session.title).toBe('Relatório original');
    expect(session.steps.map((s) => s.id)).toEqual(['s1', 's2']);
    expect(session.steps[0].screenshot).toBe('passo-01.png');
  });

  it('omite passo marcado como included: false e zera vídeos quando includeVideos é false', () => {
    const session = makeSession();
    const resolved = applyReportOptions(session, {
      includeVideos: false,
      steps: [
        { id: 's1', included: false },
        { id: 's2', included: true }
      ]
    });
    expect(resolved.session.steps.map((s) => s.id)).toEqual(['s2']);
    expect(resolved.session.videos).toEqual([]);
  });

  it('buildDefaultReportOptions espelha todos os itens da sessão', () => {
    const session = makeSession();
    const defaults = buildDefaultReportOptions(session);
    expect(defaults.title).toBe(session.title);
    expect(defaults.includedVideos).toEqual(['video-01.webm', 'video-02.webm']);
    expect(defaults.steps?.map((s) => s.id)).toEqual(['s1', 's2']);
    expect(defaults.steps?.every((s) => s.included && s.includeScreenshot)).toBe(true);
  });
});

describe('applyReportOptions em desenvolvimento', () => {
  it('ignora status e esperado/obtido, mesmo que as opções peçam', () => {
    const dev = { ...makeSession(), kind: 'dev' as const };
    const resolved = applyReportOptions(dev, buildDefaultReportOptions(dev));
    expect(resolved.includeStepStatus).toBe(false);
    expect(resolved.session.steps.every((s) => s.expected === undefined && s.actual === undefined)).toBe(true);
    expect(applyReportOptions(dev).session.steps[0].expected).toBeUndefined();
  });
});

describe('selectStepsByResult', () => {
  it('marca só os passos com o resultado pedido, mantendo a ordem', () => {
    const session = makeSession();
    const base = buildDefaultReportOptions(session);
    const failedIds = new Set(session.steps.filter((s) => s.result === 'failed').map((s) => s.id));
    const onlyFailed = selectStepsByResult(base, session, ['failed']);
    expect(onlyFailed.steps!.map((s) => s.id)).toEqual(base.steps!.map((s) => s.id));
    expect(onlyFailed.steps!.every((s) => (s.included !== false) === failedIds.has(s.id))).toBe(true);
    expect(applyReportOptions(session, onlyFailed).session.steps.every((s) => s.result === 'failed')).toBe(true);
    expect(selectStepsByResult(base, session, ['failed', 'passed', 'pending']).steps!.every((s) => s.included)).toBe(true);
  });
});
