import { describe, expect, it } from 'vitest';
import { buildElicitationContent, parseElicitationFields, sanitizeElicitationAnswer } from './mcpElicitation';

const zephyr = { type: 'object', properties: { autorizacao: { type: 'string', title: 'Autorização', enum: ['Sim, li e autorizo', 'Não autorizo'], default: 'Sim, li e autorizo' } }, required: ['autorizacao'] };

describe('mcpElicitation', () => {
  it('lê o campo Autorização do Zephyr e só libera o envio depois da escolha', () => {
    const fields = parseElicitationFields(zephyr);
    expect(fields).toEqual([{ name: 'autorizacao', label: 'Autorização', description: undefined, kind: 'choice', required: true, options: [{ value: 'Sim, li e autorizo', label: 'Sim, li e autorizo' }, { value: 'Não autorizo', label: 'Não autorizo' }] }]);
    expect(buildElicitationContent(fields, {}).missing).toEqual(['Autorização']);
    expect(buildElicitationContent(fields, { autorizacao: 'Sim, li e autorizo' })).toEqual({ content: { autorizacao: 'Sim, li e autorizo' }, missing: [] });
  });

  it('converte número, aceita lista e opção com título', () => {
    const fields = parseElicitationFields({ properties: { n: { type: 'integer' }, b: { type: 'boolean' }, m: { type: 'array', items: { anyOf: [{ const: 'a', title: 'Opção A' }] } } } });
    expect(fields.map((f) => f.kind)).toEqual(['number', 'boolean', 'multi']);
    expect(fields[2].options).toEqual([{ value: 'a', label: 'Opção A' }]);
    expect(buildElicitationContent(fields, { n: '3', b: false, m: ['a'] }).content).toEqual({ n: 3, b: false, m: ['a'] });
    expect(buildElicitationContent(fields, { n: 'x' }).missing).toEqual(['n']);
  });

  it('resposta fora do formato nunca vira aceite', () => {
    for (const raw of [true, null, 'accept', { action: 'ACCEPT' }]) expect(sanitizeElicitationAnswer(raw)).toEqual({ action: 'cancel' });
    expect(sanitizeElicitationAnswer({ action: 'accept', content: { a: 'x', b: { c: 1 } } })).toEqual({ action: 'accept', content: { a: 'x' } });
  });
});
