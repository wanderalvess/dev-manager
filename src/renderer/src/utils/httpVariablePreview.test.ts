import { describe, expect, it } from 'vitest';
import { HttpRequestItem } from '../../../shared/types';
import {
  environmentToVariableMap,
  findMissingVariables,
  hasVariables,
  isSecretVariableName,
  splitTemplate
} from './httpVariablePreview';

function makeRequest(overrides: Partial<HttpRequestItem> = {}): HttpRequestItem {
  return {
    id: 'r1',
    name: 'Teste',
    method: 'GET',
    url: 'http://{{host}}:{{port}}/api',
    params: [],
    headers: [],
    body: { mode: 'none' },
    auth: { type: 'none' },
    ...overrides
  };
}

describe('environmentToVariableMap', () => {
  it('ignora variáveis desativadas e sem nome', () => {
    const vars = environmentToVariableMap({
      id: 'e1',
      name: 'Local',
      variables: [
        { id: '1', key: 'host', value: 'localhost', enabled: true },
        { id: '2', key: 'port', value: '8181', enabled: false },
        { id: '3', key: '  ', value: 'x', enabled: true }
      ]
    });
    expect(vars).toEqual({ host: 'localhost' });
  });

  it('devolve mapa vazio sem ambiente', () => {
    expect(environmentToVariableMap(undefined)).toEqual({});
  });
});

describe('splitTemplate', () => {
  it('troca as variáveis com valor e marca as ausentes', () => {
    const segments = splitTemplate('http://{{host}}:{{ port }}/x', { host: 'localhost' });
    expect(segments).toEqual([
      { kind: 'text', text: 'http://' },
      { kind: 'resolved', text: 'localhost', name: 'host' },
      { kind: 'text', text: ':' },
      { kind: 'missing', text: '{{ port }}', name: 'port' },
      { kind: 'text', text: '/x' }
    ]);
  });

  it('trata variável vazia como ausente e reconhece as dinâmicas', () => {
    const segments = splitTemplate('{{TOKEN}}-{{$uuid}}', { TOKEN: '' });
    expect(segments.map((s) => s.kind)).toEqual(['missing', 'text', 'dynamic']);
  });

  it('devolve lista vazia para texto vazio', () => {
    expect(splitTemplate('', {})).toEqual([]);
  });
});

describe('hasVariables', () => {
  it('detecta o uso de variáveis', () => {
    expect(hasVariables('http://{{host}}/')).toBe(true);
    expect(hasVariables('http://localhost/')).toBe(false);
  });
});

describe('findMissingVariables', () => {
  it('procura em URL, headers ativos, body e auth, sem repetir', () => {
    const request = makeRequest({
      headers: [
        { id: 'h1', key: 'X-Filial', value: '{{filial}}', enabled: true },
        { id: 'h2', key: 'X-Off', value: '{{desligada}}', enabled: false }
      ],
      body: { mode: 'raw-json', raw: '{"filial": "{{filial}}", "id": "{{$uuid}}"}' },
      auth: { type: 'bearer', token: '{{TOKEN}}' }
    });
    expect(findMissingVariables(request, { host: 'localhost', port: '8181' })).toEqual(['filial', 'TOKEN']);
  });

  it('não acusa nada quando o ambiente preenche tudo', () => {
    expect(findMissingVariables(makeRequest(), { host: 'a', port: '1' })).toEqual([]);
  });
});

describe('isSecretVariableName', () => {
  it('reconhece nomes de segredo', () => {
    expect(isSecretVariableName('SENHA')).toBe(true);
    expect(isSecretVariableName('apiKey')).toBe(true);
    expect(isSecretVariableName('host')).toBe(false);
  });
});
