import { describe, it, expect } from 'vitest';
import { normalizeLogsSince, startOfTodayIso } from './dockerLogsSince';

describe('normalizeLogsSince', () => {
  it.each(['5m', '1h', '30s', '2026-12-08T00:00:00Z', '2026-12-08T10:00:00.123-03:00'])('aceita %s', (v) => {
    expect(normalizeLogsSince(v)).toBe(v);
  });

  it.each(['', '5 m', '1d', '1h; rm -rf /', '--tail', 'ontem', 42, null, undefined, '2026-13-45T99:99:99Z'])('rejeita %s', (v) => {
    expect(normalizeLogsSince(v)).toBeUndefined();
  });

  it('início do dia sem milissegundos e aceito pelo validador', () => {
    const iso = startOfTodayIso(new Date(2026, 11, 8, 15, 30));
    expect(normalizeLogsSince(iso)).toBe(iso);
    expect(new Date(iso).getHours()).toBe(0);
  });
});
