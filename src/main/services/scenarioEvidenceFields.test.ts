import { describe, expect, it } from 'vitest';
import { diffJsonFields, fieldLabel, focusApiResponse, MISSING_FIELD, normalizeFieldPaths, readFields } from './scenarioEvidenceFields';

describe('normalizeFieldPaths', () => {
  it('tira o prefixo $., espaços, vazios e repetidos', () => {
    expect(normalizeFieldPaths(['$.data.lote', ' data.lote ', '', '  ', 'data.itens[0].id'])).toEqual(['data.lote', 'data.itens[0].id']);
    expect(normalizeFieldPaths(undefined)).toEqual([]);
  });
});

describe('fieldLabel', () => {
  it('usa o último nome, sem índice', () => {
    expect(fieldLabel('data.preVendaItens[0].idRetaguardaProdutoLote')).toBe('idRetaguardaProdutoLote');
    expect(fieldLabel('lista[2]')).toBe('lista');
  });
});

describe('readFields / focusApiResponse', () => {
  const body = JSON.stringify({ data: { itens: [{ lote: '20-PR20LT1-1' }], total: 0 } });

  it('lê os campos pedidos e marca o que não existe', () => {
    expect(readFields(body, ['data.itens[0].lote', 'data.total', 'data.nada'])).toEqual({
      'data.itens[0].lote': '20-PR20LT1-1',
      'data.total': 0,
      'data.nada': MISSING_FIELD
    });
  });

  it('monta a resposta enxuta só com status e campos', () => {
    const text = focusApiResponse({ status: 200, body }, ['data.itens[0].lote']);
    expect(JSON.parse(text!)).toEqual({ status: 200, campos: { 'data.itens[0].lote': '20-PR20LT1-1' } });
  });

  it('devolve undefined quando o corpo não é JSON ou não há campos', () => {
    expect(focusApiResponse({ status: 500, body: '<html>erro</html>' }, ['a'])).toBeUndefined();
    expect(focusApiResponse({ status: 200, body }, [])).toBeUndefined();
    expect(focusApiResponse(undefined, ['a'])).toBeUndefined();
  });
});

describe('diffJsonFields', () => {
  it('lista só as folhas que mudaram, com o caminho completo', () => {
    const before = { ok: true, data: { id: '1', itens: [{ lote: '20-PR20LT1', qtd: 16 }] } };
    const after = { ok: true, data: { id: '1', itens: [{ lote: '20-PR20LT1-1', qtd: 16 }] } };
    expect(diffJsonFields(before, after)).toEqual(['data.itens[0].lote']);
  });

  it('inclui campos que só existem de um lado e respeita o limite', () => {
    expect(diffJsonFields({ a: 1 }, { a: 1, b: 2 })).toEqual(['b']);
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, i]));
    const other = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, i + 1]));
    expect(diffJsonFields(many, other, 5)).toHaveLength(5);
  });

  it('não acusa diferença entre respostas iguais', () => {
    expect(diffJsonFields({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toEqual([]);
  });

  it('deixa de fora chave com ponto no nome, que não se relê pelo caminho', () => {
    expect(diffJsonFields({ 'a.b': 1, c: 1 }, { 'a.b': 2, c: 2 })).toEqual(['c']);
  });
});
