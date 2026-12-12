import { describe, expect, it } from 'vitest';
import { DEFAULT_REPLAY_OPTIONS, sanitizeReplayOptions } from './evidenceReplayOptions';

describe('sanitizeReplayOptions', () => {
  it('returns defaults for missing or invalid input', () => {
    expect(sanitizeReplayOptions(undefined)).toEqual(DEFAULT_REPLAY_OPTIONS);
    expect(sanitizeReplayOptions({ countdownMs: 'x', focusWindow: 'yes' })).toEqual(DEFAULT_REPLAY_OPTIONS);
  });

  it('clamps numbers to safe limits and rounds retries', () => {
    const o = sanitizeReplayOptions({ windowTimeoutMs: 999999, retries: 3.7, speedFactor: 0, settleMs: -5 });
    expect(o.windowTimeoutMs).toBe(120000);
    expect(o.retries).toBe(4);
    expect(o.speedFactor).toBe(0.25);
    expect(o.settleMs).toBe(0);
  });

  it('keeps valid booleans', () => {
    expect(sanitizeReplayOptions({ continueOnError: true, recordDelays: false })).toMatchObject({ continueOnError: true, recordDelays: false });
  });
});
