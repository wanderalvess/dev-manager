import { afterEach, describe, expect, it, vi } from 'vitest';
import { withNativeDialog } from './nativeDialog';

/** A suíte roda sem DOM: basta saber se a marca está na página. */
function fakePage() {
  const present = new Set<object>();
  const createElement = () => {
    const el = { hidden: false, setAttribute: vi.fn(), remove: () => present.delete(el) };
    return el;
  };
  vi.stubGlobal('document', { createElement, body: { appendChild: (el: object) => present.add(el) } });
  return present;
}

afterEach(() => vi.unstubAllGlobals());

describe('withNativeDialog', () => {
  it('marca a página só enquanto o diálogo está aberto e devolve a escolha', async () => {
    const present = fakePage();
    const picked = await withNativeDialog(async () => {
      expect(present.size).toBe(1);
      return 'D:\\Videos';
    });
    expect(picked).toBe('D:\\Videos');
    expect(present.size).toBe(0);
  });

  it('tira a marca mesmo se o diálogo falhar, senão a sessão ficaria escondida', async () => {
    const present = fakePage();
    await expect(withNativeDialog(() => Promise.reject(new Error('falhou')))).rejects.toThrow('falhou');
    expect(present.size).toBe(0);
  });
});
