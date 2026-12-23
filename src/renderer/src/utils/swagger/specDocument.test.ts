import { describe, expect, it } from 'vitest';
import example from '../../components/http/swagger/exampleSpec.json';
import { convertSpecText, detectSpecFormat, parseSpecText } from './specParse';
import { normalizeSpec } from './specNormalize';
import { exampleFromSchema, schemaProperties, schemaTypeLabel } from './specSchema';
import { validateSpec } from './specValidate';

const exampleText = JSON.stringify(example, null, 2);

describe('leitura do texto', () => {
  it('reconhece JSON e YAML', () => {
    expect(detectSpecFormat('  { "swagger": "2.0" }')).toBe('json');
    expect(detectSpecFormat('swagger: "2.0"')).toBe('yaml');
  });

  it('aponta a linha do erro de sintaxe', () => {
    expect(parseSpecText('{\n  "a": 1,\n}').issue).toMatchObject({ severity: 'error', line: 3 });
    expect(parseSpecText('a: 1\nb: [1,\nc: 2').issue?.line).toBeGreaterThan(1);
  });

  it('mantém data sem aspas como texto', () => {
    expect(parseSpecText('lastChange: 2024-09-13T10:25:43').document?.lastChange).toBe('2024-09-13T10:25:43');
  });

  it('converte JSON para YAML e volta sem perder nada', () => {
    const asYaml = convertSpecText(exampleText, 'yaml');
    expect(asYaml).toContain('basePath: /api/exemplo/v1');
    expect(JSON.parse(convertSpecText(asYaml, 'json'))).toEqual(example);
  });
});

describe('documento de exemplo', () => {
  const model = normalizeSpec(example);

  it('passa na validação', () => {
    expect(validateSpec(example)).toEqual([]);
  });

  it('monta as operações agrupadas pela tag', () => {
    expect(model.versionLabel).toBe('Swagger 2.0');
    expect(model.tags.map((tag) => tag.name)).toEqual(['Produtos']);
    expect(model.tags[0].operations.map((operation) => operation.id)).toEqual([
      'GET /produtos',
      'POST /produtos',
      'GET /produtos/{id}'
    ]);
    expect(model.tags[0].operations[0].parameters.map((parameter) => parameter.name)).toEqual(['page', 'pageSize', 'name']);
    expect(model.tags[0].operations[0].security).toEqual(['Authorization']);
  });

  it('usa o ambiente do API Studio quando não há host', () => {
    expect(model.servers).toEqual(['http://{{host}}:{{port}}/api/exemplo/v1']);
  });

  it('lê o corpo do cadastro', () => {
    expect(model.tags[0].operations[1].requestBody).toMatchObject({ contentType: 'application/json', required: true });
  });

  it('gera exemplo e corta a referência circular do erro', () => {
    expect(exampleFromSchema(model.document, { $ref: '#/definitions/ProdutoPagina' })).toMatchObject({
      items: [{ name: 'Caneta azul' }],
      hasNext: false
    });
    expect(exampleFromSchema(model.document, { $ref: '#/definitions/Erro' })).toMatchObject({ details: [{}] });
    expect(schemaTypeLabel(model.document, { type: 'array', items: { $ref: '#/definitions/Produto' } })).toBe('Produto[]');
    expect(schemaProperties(model.document, { $ref: '#/definitions/Erro' }).find((p) => p.name === 'code')?.required).toBe(true);
  });
});

describe('OpenAPI 3', () => {
  const document = {
    openapi: '3.0.1',
    info: { title: 'x', version: '1' },
    servers: [{ url: '/base/{v}', variables: { v: { default: 'v2' } } }],
    paths: {
      '/a': {
        post: {
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { n: { type: 'integer' } } } } } },
          responses: { '201': { description: 'criado' } }
        }
      }
    },
    components: { securitySchemes: { token: { type: 'http', scheme: 'bearer' } } }
  };

  it('lê servidor, corpo e segurança', () => {
    const model = normalizeSpec(document);
    expect(model.servers).toEqual(['http://{{host}}:{{port}}/base/v2']);
    expect(model.tags[0].operations[0].requestBody).toMatchObject({ contentType: 'application/json', required: true });
    expect(model.securitySchemes[0].type).toBe('bearer');
  });
});

describe('documento de fora', () => {
  it('não carrega variáveis do ambiente', () => {
    const model = normalizeSpec({
      swagger: '2.0',
      host: '{{TOKEN}}.exemplo.com',
      basePath: '@exemplo.com',
      paths: { '/x': { get: { parameters: [{ name: 'q', in: 'query', type: 'string', default: '{{ TOKEN }}' }], responses: {} } } }
    });
    expect(model.servers[0]).toBe('http://{TOKEN}.exemplo.com/@exemplo.com');
    expect(model.tags[0].operations[0].parameters[0].defaultValue).toBe('{TOKEN}');
  });

  it('aponta referência quebrada, parâmetro de caminho ausente e operationId repetido', () => {
    const messages = validateSpec({
      swagger: '2.0',
      info: { title: 't', version: '1' },
      paths: {
        '/a/{id}': { get: { operationId: 'op', responses: { '200': { schema: { $ref: '#/definitions/Nada' } } } } },
        '/b': { get: { operationId: 'op', responses: {} } }
      }
    }).map((issue) => issue.message);
    expect(messages.join('\n')).toMatch(/\{id\}/);
    expect(messages.join('\n')).toMatch(/repetido/);
    expect(messages.join('\n')).toMatch(/nenhuma resposta/);
    expect(messages.join('\n')).toMatch(/Referência não encontrada/);
  });
});
