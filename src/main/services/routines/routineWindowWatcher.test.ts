import { describe, expect, it } from 'vitest';
import { buildWatchScript } from './routineWindowWatcher';

describe('buildWatchScript', () => {
  it('só números entram no script', () => {
    const script = buildWatchScript({ routineCode: '0316', since: 1000.7, limitMs: 500 });
    expect(script).toContain("'^(PCSIS0*316)$'");
    expect(script).toContain('FromUnixTimeMilliseconds(1000)');
    expect(script).not.toMatch(/__[A-Z]+__/);
    expect(buildWatchScript({ routineCode: '000', programName: 'PCINF000', since: 0, limitMs: 1 })).toContain("'^(PCSIS0*0|PCINF000)$'");
    expect(buildWatchScript({ routineCode: '1', programName: "X'; calc", since: 0, limitMs: 1 })).not.toContain('calc');
    expect(() => buildWatchScript({ routineCode: "1'; calc", since: 0, limitMs: 1 })).toThrow();
  });
});
