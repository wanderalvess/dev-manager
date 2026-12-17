import { describe, expect, it } from 'vitest';
import { backoffMs, countPendingDays, isPortalSendDue, isSharedWriteDue, safeErrorMessage } from './usageReportSchedule';

const NOW = new Date('2026-12-09T12:00:00Z');

describe('backoffMs', () => {
  it('cresce a cada falha e para em 6 horas', () => {
    expect([1, 2, 3, 4, 5, 6, 50].map(backoffMs)).toEqual([1, 5, 30, 120, 360, 360, 360].map((m) => m * 60_000));
    expect(backoffMs(0)).toBe(60_000);
  });
});

describe('isPortalSendDue', () => {
  it('envia uma vez por dia', () => {
    expect(isPortalSendDue({}, '2026-12-09', NOW)).toBe(true);
    expect(isPortalSendDue({ lastSentDay: '2026-12-09' }, '2026-12-09', NOW)).toBe(false);
    expect(isPortalSendDue({ lastSentDay: '2026-12-08' }, '2026-12-09', NOW)).toBe(true);
  });

  it('com falhas, espera o backoff antes de tentar de novo', () => {
    const state = { failures: 2, nextRetryAt: new Date(NOW.getTime() + 60_000).toISOString() };
    expect(isPortalSendDue(state, '2026-12-09', NOW)).toBe(false);
    expect(isPortalSendDue({ ...state, nextRetryAt: new Date(NOW.getTime() - 1).toISOString() }, '2026-12-09', NOW)).toBe(true);
  });
});

describe('isSharedWriteDue', () => {
  it('grava uma vez por dia', () => {
    expect(isSharedWriteDue({}, '2026-12-09')).toBe(true);
    expect(isSharedWriteDue({ sharedLastWriteDay: '2026-12-09' }, '2026-12-09')).toBe(false);
  });
});

describe('countPendingDays', () => {
  it('conta os dias depois do último envio, ou todos se nunca enviou', () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09'];
    expect(countPendingDays(days, undefined)).toBe(3);
    expect(countPendingDays(days, '2026-12-08')).toBe(1);
    expect(countPendingDays(days, '2026-12-09')).toBe(0);
  });
});

describe('safeErrorMessage', () => {
  it('troca a chave por *** e limita o tamanho', () => {
    expect(safeErrorMessage(new Error('HTTP 401 com chave segredo123'), ['segredo123'])).toBe('HTTP 401 com chave ***');
    expect(safeErrorMessage('x'.repeat(500))).toHaveLength(200);
  });
});
