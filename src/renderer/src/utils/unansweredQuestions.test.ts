import { beforeEach, describe, expect, it } from 'vitest';
import { clearUnanswered, loadUnanswered, recordUnanswered, UNANSWERED_STORAGE_KEY } from './unansweredQuestions';

const makeStorage = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};

describe('unansweredQuestions', () => {
  let storage: ReturnType<typeof makeStorage>;
  beforeEach(() => {
    storage = makeStorage();
  });

  it('guarda a pergunta e soma quando se repete (sem distinguir maiúsculas/espaços), no topo', () => {
    recordUnanswered('Como funciona o limite de crédito?', 'shared', storage, new Date('2026-12-01T10:00:00Z'));
    recordUnanswered('outra coisa', 'shared', storage);
    const list = recordUnanswered('  como funciona  o LIMITE de crédito?', 'shared', storage, new Date('2026-12-02T10:00:00Z'));
    expect(list.map((q) => [q.question, q.count])).toEqual([['Como funciona o limite de crédito?', 2], ['outra coisa', 1]]);
    expect(list[0].at).toBe('2026-12-02T10:00:00.000Z');
  });

  it('a mesma pergunta em escopos diferentes são itens diferentes', () => {
    recordUnanswered('x', 'mine', storage);
    expect(recordUnanswered('x', 'shared', storage)).toHaveLength(2);
  });

  it('limita a 100, ignora vazias e tolera storage corrompido', () => {
    for (let i = 0; i < 105; i += 1) recordUnanswered(`pergunta ${i}`, 'shared', storage);
    expect(loadUnanswered(storage)).toHaveLength(100);
    expect(recordUnanswered('   ', 'shared', storage)).toHaveLength(100);
    storage.setItem(UNANSWERED_STORAGE_KEY, '{lixo');
    expect(loadUnanswered(storage)).toEqual([]);
  });

  it('clearUnanswered esvazia', () => {
    recordUnanswered('x', 'shared', storage);
    clearUnanswered(storage);
    expect(loadUnanswered(storage)).toEqual([]);
  });
});
