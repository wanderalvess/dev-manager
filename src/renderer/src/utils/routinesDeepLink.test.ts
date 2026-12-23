import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initialRoutinesArea, onRoutinesAreaRequested, rememberRoutinesArea, requestRoutinesArea } from './routinesDeepLink';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  const target = new EventTarget();
  vi.stubGlobal('window', Object.assign(target, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } }));
  rememberRoutinesArea('routines');
});

describe('routinesDeepLink', () => {
  it('lembra a última área e ignora valor desconhecido', () => {
    rememberRoutinesArea('objects');
    expect(initialRoutinesArea()).toBe('objects');
    store.set('devManager:routines:area', 'outra');
    expect(initialRoutinesArea()).toBe('routines');
  });

  it('o pedido de outra tela vence a última usada, uma vez só', () => {
    const listener = vi.fn();
    const off = onRoutinesAreaRequested(listener);
    requestRoutinesArea('services');
    expect(listener).toHaveBeenCalledWith('services');
    expect(initialRoutinesArea()).toBe('services');
    rememberRoutinesArea('routines');
    expect(initialRoutinesArea()).toBe('routines');
    off();
    requestRoutinesArea('objects');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
