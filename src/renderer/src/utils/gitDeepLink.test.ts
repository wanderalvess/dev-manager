import { beforeEach, describe, expect, it, vi } from 'vitest';
import { onGitRepoRequested, requestGitRepo } from './gitDeepLink';

beforeEach(() => vi.stubGlobal('window', new EventTarget()));

describe('gitDeepLink', () => {
  it('guarda o pedido feito antes de a tela montar e o entrega uma vez só', () => {
    requestGitRepo('C:\\repos\\api');
    const first = vi.fn();
    onGitRepoRequested(first)();
    expect(first).toHaveBeenCalledExactlyOnceWith('C:\\repos\\api');
    const second = vi.fn();
    onGitRepoRequested(second)();
    expect(second).not.toHaveBeenCalled();
  });

  it('entrega na hora com a tela aberta e para ao sair', () => {
    const listener = vi.fn();
    const off = onGitRepoRequested(listener);
    requestGitRepo('C:\\repos\\web');
    expect(listener).toHaveBeenCalledWith('C:\\repos\\web');
    off();
    requestGitRepo('C:\\repos\\outro');
    expect(listener).toHaveBeenCalledTimes(1);
    onGitRepoRequested(() => undefined)();
  });
});
