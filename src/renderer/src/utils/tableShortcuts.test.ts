import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_RECENT_TABLES, NO_SHORTCUTS, findListedTable, readStoredShortcuts, storeShortcuts, toggleFavorite, touchRecent, visibleShortcuts
} from './tableShortcuts';

describe('favoritas e recentes', () => {
  it('fixa em ordem alfabética e tira ao repetir', () => {
    const s = ['PCPEDC', 'PCCLIENT'].reduce(toggleFavorite, NO_SHORTCUTS);
    expect(s.favorites).toEqual(['PCCLIENT', 'PCPEDC']);
    expect(toggleFavorite(s, 'PCPEDC').favorites).toEqual(['PCCLIENT']);
  });

  it('a última consultada vai para o topo, sem repetir', () => {
    const s = ['A', 'B', 'C', 'A'].reduce(touchRecent, NO_SHORTCUTS);
    expect(s.recents).toEqual(['A', 'C', 'B']);
    expect(touchRecent(s, 'A')).toBe(s);
  });

  it('mostra só o que existe, não repete favorita e completa a lista mesmo com várias favoritas', () => {
    const all = Array.from({ length: 14 }, (_, i) => `T${i}`);
    let s = all.reduce(touchRecent, NO_SHORTCUTS);
    s = ['T13', 'T12', 'SUMIU'].reduce(toggleFavorite, s);
    const v = visibleShortcuts(s, all);
    expect(v.favorites).toEqual(['T12', 'T13']);
    expect(v.recents).toHaveLength(MAX_RECENT_TABLES);
    expect(v.recents[0]).toBe('T11');
  });

  it('com a lista ainda carregando, mostra as favoritas guardadas', () => {
    expect(visibleShortcuts({ favorites: ['PCPEDC'], recents: ['PCMOV'] }, [])).toEqual({ favorites: ['PCPEDC'], recents: ['PCMOV'] });
  });

  it('acha a tabela do SELECT na lista, com ou sem o schema do PostgreSQL', () => {
    expect(findListedTable('PCPEDC', ['PCPEDC'])).toBe('PCPEDC');
    expect(findListedTable('cliente', ['public.cliente'])).toBe('public.cliente');
    expect(findListedTable('VW_X', ['PCPEDC'])).toBeNull();
  });
});

describe('armazenamento', () => {
  beforeEach(() => {
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('guarda por conexão', () => {
    storeShortcuts({ c1: { favorites: ['A'], recents: [] }, c2: { favorites: [], recents: ['B'] } });
    expect(readStoredShortcuts()).toEqual({ c1: { favorites: ['A'], recents: [] }, c2: { favorites: [], recents: ['B'] } });
  });

  it.each(['{', '[]', 'null', '{"c1":null}', '{"c1":{"favorites":"x","recents":[1,"A"]}}'])('conteúdo estragado (%s) não derruba a tela', (raw) => {
    localStorage.setItem('devManager:dbTableShortcuts', raw);
    const c1 = readStoredShortcuts().c1;
    if (c1) expect(c1.favorites).toEqual([]);
  });
});
