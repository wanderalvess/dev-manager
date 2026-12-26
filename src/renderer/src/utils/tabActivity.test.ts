import { describe, expect, it, vi } from 'vitest';
import { createTabActivityStore, summarizeTabActivity } from './tabActivity';

describe('createTabActivityStore', () => {
  it('guarda um aviso por origem e retira com null', () => {
    const store = createTabActivityStore();
    store.set('a', { tab: 'database', kind: 'running', label: 'Consulta em execução' });
    store.set('b', { tab: 'database', kind: 'unsaved', label: 'Transação sem commit' });
    expect(store.get()).toHaveLength(2);
    store.set('a', null);
    expect(store.get()).toEqual([{ tab: 'database', kind: 'unsaved', label: 'Transação sem commit' }]);
  });

  it('só notifica quando algo muda', () => {
    const store = createTabActivityStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.set('a', null);
    store.set('a', { tab: 'deploy', kind: 'running', label: 'Deploy em andamento' });
    store.set('a', { tab: 'deploy', kind: 'running', label: 'Deploy em andamento' });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.set('a', null);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('summarizeTabActivity', () => {
  it('escolhe o aviso mais importante e junta os textos sem repetir', () => {
    const activities = [
      { tab: 'database', kind: 'unsaved' as const, label: 'Transação sem commit' },
      { tab: 'database', kind: 'running' as const, label: 'Consulta em execução' },
      { tab: 'database', kind: 'running' as const, label: 'Consulta em execução' },
      { tab: 'evidence', kind: 'recording' as const, label: 'Gravando a tela' }
    ];
    expect(summarizeTabActivity(activities, 'database')).toEqual({
      kind: 'running',
      label: 'Consulta em execução, Transação sem commit'
    });
  });

  it('não avisa página sem atividade', () => {
    expect(summarizeTabActivity([], 'database')).toBeNull();
  });
});
