import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startMonitorLoop } from './monitorLoop';

describe('startMonitorLoop', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('repete no intervalo, pula com a janela escondida e para', () => {
    const check = vi.fn();
    let hidden = false;
    const stop = startMonitorLoop(check, 15, { isHidden: () => hidden });
    expect(check).not.toHaveBeenCalled();
    vi.advanceTimersByTime(15_000);
    expect(check).toHaveBeenCalledTimes(1);
    hidden = true;
    vi.advanceTimersByTime(30_000);
    expect(check).toHaveBeenCalledTimes(1);
    hidden = false;
    stop();
    vi.advanceTimersByTime(60_000);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it('ao voltar para a tela, checa uma vez na hora', () => {
    const check = vi.fn();
    const stop = startMonitorLoop(check, 60, { checkNow: true, isHidden: () => false });
    expect(check).toHaveBeenCalledTimes(1);
    stop();
  });
});
