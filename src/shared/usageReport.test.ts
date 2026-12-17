import { describe, expect, it } from 'vitest';
import type { UsageDays } from './usageMetricsTypes';
import {
  USAGE_REPORT_DAYS,
  buildUsageReport,
  isValidSharedFolder,
  serializeUsageReport,
  usageReportFilename,
  usageReportSharedFilename,
  validateUsageReport
} from './usageReport';

const NOW = new Date(2026, 11, 9, 12, 0, 0); // 2026-12-09
const ID = '123e4567-e89b-42d3-a456-426614174000';

const counter = (extra: Record<string, unknown> = {}) => ({ runs: 2, ok: 2, failed: 0, totalMs: 4000, okMs: 4000, ...extra });
const days = (): UsageDays => ({
  '2026-12-09': {
    'environment/pipeline-one-click/ui': counter(),
    'karaf/karaf_list_bundles/mcp': counter({ runs: 3, ok: 3, okMs: 300, totalMs: 300, risk: 'read' }),
    'database/db_run_backup/mcp': counter({ runs: 1, ok: 1, risk: 'destructive' })
  },
  '2026-12-08': { 'git/commit/ui': counter() },
  '2026-01-01': { 'git/commit/ui': counter() } // fora da janela
});

const build = (extra: Record<string, unknown> = {}) =>
  buildUsageReport({ installId: ID, appVersion: '1.96.0', days: days(), baselines: {}, now: NOW, ...extra } as never);

describe('buildUsageReport', () => {
  it('leva os dias da janela, em ordem, e deixa de fora o que é mais antigo', () => {
    const r = build();
    expect(r.days.map((d) => d.date)).toEqual(['2026-12-08', '2026-12-09']);
    expect(r.periodEnd).toBe('2026-12-09');
    expect(r.periodStart).toBe('2026-11-10');
    expect(USAGE_REPORT_DAYS).toBe(30);
  });

  it('conta as chamadas MCP por nível de risco', () => {
    const day = build().days[1];
    expect(day.mcpCallsByRisk).toEqual({ read: 3, write: 0, destructive: 1 });
  });

  it('põe o tempo economizado do dia em minutos', () => {
    const r = build({ baselines: {} });
    expect(r.days.every((d) => Number.isInteger(d.savedMinutes) && d.savedMinutes >= 0)).toBe(true);
  });

  it('só leva o papel quando a pessoa escolheu', () => {
    expect(build().role).toBeUndefined();
    expect(build({ role: 'qa' }).role).toBe('qa');
  });

  it('descarta chave fora do padrão em vez de enviá-la', () => {
    const r = build({ days: { '2026-12-09': { 'C:\\Users\\maria/x/ui': counter(), 'git/commit/ui': counter() } } });
    expect(r.days[0].counters).toHaveLength(1);
    expect(JSON.stringify(r)).not.toContain('maria');
  });
});

describe('validateUsageReport', () => {
  it('aceita o que o construtor gera', () => {
    expect(validateUsageReport(build())).toEqual([]);
    expect(validateUsageReport(build({ role: 'dev' }))).toEqual([]);
  });

  it('rejeita qualquer campo fora do contrato (nada sensível passa)', () => {
    const r = JSON.parse(serializeUsageReport(build()));
    expect(validateUsageReport({ ...r, userName: 'maria' })).not.toEqual([]);
    expect(validateUsageReport({ ...r, days: [{ ...r.days[0], sql: 'select 1' }] })).not.toEqual([]);
    const counters = [{ ...r.days[0].counters[0], path: 'C:\\x' }];
    expect(validateUsageReport({ ...r, days: [{ ...r.days[0], counters }] })).not.toEqual([]);
  });

  it('rejeita módulo/ação que não seguem o padrão de chave e valores negativos', () => {
    const r = JSON.parse(serializeUsageReport(build()));
    const bad = { ...r.days[0].counters[0], action: 'SELECT * FROM x' };
    expect(validateUsageReport({ ...r, days: [{ ...r.days[0], counters: [bad] }] })).not.toEqual([]);
    const neg = { ...r.days[0].counters[0], runs: -1 };
    expect(validateUsageReport({ ...r, days: [{ ...r.days[0], counters: [neg] }] })).not.toEqual([]);
  });

  it('rejeita installId que não é UUID, papel desconhecido e entrada que não é objeto', () => {
    const r = JSON.parse(serializeUsageReport(build()));
    expect(validateUsageReport({ ...r, installId: 'maria@empresa.com' })).not.toEqual([]);
    expect(validateUsageReport({ ...r, role: 'admin' })).not.toEqual([]);
    expect(validateUsageReport(null)).not.toEqual([]);
    expect(validateUsageReport([])).not.toEqual([]);
  });
});

describe('nomes de arquivo e pasta compartilhada', () => {
  it('segue o padrão pedido', () => {
    expect(usageReportFilename(ID, '2026-12-09')).toBe(`hub-usage-${ID}-2026-12-09.json`);
    expect(usageReportSharedFilename(ID)).toBe(`hub-usage-${ID}.json`);
  });

  it('aceita pasta absoluta ou de rede e recusa o resto', () => {
    for (const ok of ['C:\\metricas', '\\\\servidor\\hub-metricas\\', '/mnt/metricas']) expect(isValidSharedFolder(ok)).toBe(true);
    for (const bad of ['', 'relativa/pasta', 'C:\\a\\..\\b', '\\\\srv\\x\\..\\y', 'C:\\a\0b', 7]) expect(isValidSharedFolder(bad)).toBe(false);
  });
});
