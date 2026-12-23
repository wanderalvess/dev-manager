import { describe, expect, it, vi } from 'vitest';
import { LOGIN_RECHECK_MS, createLoginWatch } from './wtaLoginProbe';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('createLoginWatch', () => {
  it('confere em segundo plano, espaça as tentativas e para de perguntar depois que respondeu', async () => {
    let t = 0;
    const probe = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const watch = createLoginWatch(probe, () => t);
    expect(watch(8080, true)).toBeUndefined();
    expect(watch(8080, true)).toBeUndefined();
    await flush();
    expect(watch(8080, true)).toBe(false);
    expect(probe).toHaveBeenCalledTimes(1);
    t = LOGIN_RECHECK_MS;
    watch(8080, true);
    await flush();
    t *= 10;
    expect(watch(8080, true)).toBe(true);
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it('com a porta fechada não pergunta, e a resposta de antes da parada não vale', async () => {
    let answer: (ok: boolean) => void = () => undefined;
    const probe = vi.fn(() => new Promise<boolean>((r) => (answer = r)));
    const watch = createLoginWatch(probe, () => 0);
    expect(watch(8080, false)).toBeUndefined();
    expect(probe).not.toHaveBeenCalled();
    watch(8080, true);
    const old = answer;
    watch(8080, false);
    watch(8080, true);
    old(true);
    await flush();
    expect(watch(8080, true)).toBeUndefined();
    expect(probe).toHaveBeenCalledTimes(2);
  });
});
