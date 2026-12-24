import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasPageRefresh, onPageRefreshChange, registerPageRefresh, runPageRefresh } from './pageRefreshBus';

describe('pageRefreshBus', () => {
  afterEach(() => vi.restoreAllMocks());

  it('recarrega só a tela aberta', async () => {
    const docs = vi.fn();
    const routines = vi.fn();
    const offDocs = registerPageRefresh('docs', docs);
    const offRoutines = registerPageRefresh('routines', routines);
    await runPageRefresh('docs');
    expect(docs).toHaveBeenCalledTimes(1);
    expect(routines).not.toHaveBeenCalled();
    offDocs();
    offRoutines();
  });

  it('ignora tela sem recarga própria ou já desmontada', async () => {
    const handler = vi.fn();
    registerPageRefresh('docs', handler)();
    await runPageRefresh('docs');
    await runPageRefresh('help');
    expect(handler).not.toHaveBeenCalled();
  });

  it('desregistrar o antigo não remove o que entrou no lugar', async () => {
    const current = vi.fn();
    const offOld = registerPageRefresh('docs', vi.fn());
    const offCurrent = registerPageRefresh('docs', current);
    offOld();
    await runPageRefresh('docs');
    expect(current).toHaveBeenCalledTimes(1);
    offCurrent();
  });

  it('diz se a tela tem recarga própria e avisa quando isso muda', () => {
    const changed = vi.fn();
    const stop = onPageRefreshChange(changed);
    expect(hasPageRefresh('karaf')).toBe(false);
    const off = registerPageRefresh('karaf', vi.fn());
    expect(hasPageRefresh('karaf')).toBe(true);
    off();
    expect(hasPageRefresh('karaf')).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
    stop();
    registerPageRefresh('karaf', vi.fn())();
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('falha da tela não estoura no recarregar geral', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const off = registerPageRefresh('docs', () => Promise.reject(new Error('fora do ar')));
    await expect(runPageRefresh('docs')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
    off();
  });
});
