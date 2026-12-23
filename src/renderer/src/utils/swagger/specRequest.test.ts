import { describe, expect, it } from 'vitest';
import example from '../../components/http/swagger/exampleSpec.json';
import { normalizeSpec } from './specNormalize';
import { buildSpecRequest, initialValues, missingRequired, usesEnvironmentToken, type SpecRequestInput } from './specRequest';
import type { SpecOperationModel } from './specTypes';

const model = normalizeSpec(example);
const list = model.tags[0].operations[0];

const makeInput = (overrides: Partial<SpecRequestInput> = {}): SpecRequestInput => ({
  server: model.servers[0],
  operation: list,
  schemes: model.securitySchemes,
  values: initialValues(list),
  body: '',
  authValues: {},
  ...overrides
});

const makeOperation = (overrides: Partial<SpecOperationModel>): SpecOperationModel => ({ ...list, ...overrides });

describe('initialValues', () => {
  it('parte dos valores padrão', () => {
    expect(initialValues(list)).toEqual({ 'query:page': '1', 'query:pageSize': '10' });
  });
});

describe('buildSpecRequest', () => {
  it('monta a URL e só envia os parâmetros preenchidos', () => {
    const request = buildSpecRequest(makeInput());
    expect(request.url).toBe('http://{{host}}:{{port}}/api/exemplo/v1/produtos');
    expect(request.params.map((p) => `${p.key}=${p.value}`)).toEqual(['page=1', 'pageSize=10']);
    expect(request.auth.type).toBe('winthor-auth');
  });

  it('usa o que foi informado em Autorizar, como digitado', () => {
    const request = buildSpecRequest(makeInput({ authValues: { Authorization: 'Bearer abc' } }));
    expect(request.headers).toContainEqual(expect.objectContaining({ key: 'Authorization', value: 'Bearer abc' }));
    expect(request.auth.type).toBe('none');
  });

  it('codifica parâmetro de caminho e envia o corpo', () => {
    const operation = makeOperation({
      method: 'POST',
      path: '/produtos/{id}',
      security: [],
      parameters: [{ name: 'id', in: 'path', required: true, description: '', type: 'string' }],
      requestBody: { contentType: 'application/json', required: true, description: '' }
    });
    const request = buildSpecRequest(makeInput({ operation, values: { 'path:id': 'a/b' }, body: '{"a":1}' }));
    expect(request.url.endsWith('/produtos/a%2Fb')).toBe(true);
    expect(request.body).toEqual({ mode: 'raw-json', raw: '{"a":1}' });
    expect(missingRequired(operation, {}, '')).toEqual(['id', 'corpo']);
  });
});

describe('usesEnvironmentToken', () => {
  it.each([
    ['http://{{host}}:{{port}}/api', true],
    ['https://{{host}}/api', true],
    ['http://{{host}}:8181', true],
    ['http://outro.com/api', false],
    ['http://outro.com/{{host}}', false],
    ['http://{{host}}:{{port}}@outro.com', false],
    ['http://{{host}}.outro.com', false]
  ])('servidor %s → %s', (server, expected) => {
    expect(usesEnvironmentToken(makeInput({ server }))).toBe(expected);
  });
});
