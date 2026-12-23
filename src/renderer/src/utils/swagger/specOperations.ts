import { dereference, schemaTypeLabel } from './specSchema';
import type {
  SpecObject,
  SpecOperationModel,
  SpecParameter,
  SpecRequestBodyModel,
  SpecResponseModel
} from './specTypes';

export const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'] as const;

const text = (value: unknown): string => (value === undefined || value === null ? '' : String(value));

const optionalText = (value: unknown): string | undefined => (value === undefined ? undefined : String(value));

function toParameter(document: SpecObject, raw: SpecObject): SpecParameter {
  // OpenAPI 3 descreve o tipo em `schema`; Swagger 2 descreve no próprio parâmetro.
  const schema: SpecObject = raw.schema ? dereference(document, raw.schema) : raw;
  const options = schema.enum || schema.items?.enum;
  return {
    name: text(raw.name),
    in: raw.in,
    description: text(raw.description),
    required: Boolean(raw.required),
    type: schemaTypeLabel(document, raw.schema || raw),
    defaultValue: optionalText(schema.default),
    example: optionalText(raw['x-example'] ?? raw.example ?? schema.example),
    options: Array.isArray(options) ? options.map(String) : undefined
  };
}

/** Parâmetros do caminho e da operação juntos; os da operação vencem os do caminho. */
function collectParameters(document: SpecObject, pathItem: SpecObject, operation: SpecObject): SpecObject[] {
  const merged = new Map<string, SpecObject>();
  for (const entry of [...(pathItem.parameters || []), ...(operation.parameters || [])]) {
    const parameter = dereference(document, entry);
    merged.set(`${parameter.in}:${parameter.name}`, parameter);
  }
  return [...merged.values()];
}

function pickContent(content: SpecObject | undefined): { contentType: string; media: SpecObject } | undefined {
  if (!content) return undefined;
  const types = Object.keys(content);
  const contentType = types.find((type) => type.includes('json')) || types[0];
  return contentType ? { contentType, media: content[contentType] || {} } : undefined;
}

function toRequestBody(document: SpecObject, operation: SpecObject, parameters: SpecObject[]): SpecRequestBodyModel | undefined {
  const bodyParameter = parameters.find((parameter) => parameter.in === 'body');
  if (bodyParameter) {
    return {
      contentType: (operation.consumes || document.consumes || ['application/json'])[0],
      required: Boolean(bodyParameter.required),
      description: text(bodyParameter.description),
      schema: bodyParameter.schema
    };
  }
  if (!operation.requestBody) return undefined;
  const body = dereference(document, operation.requestBody);
  const picked = pickContent(body.content);
  return {
    contentType: picked?.contentType || 'application/json',
    required: Boolean(body.required),
    description: text(body.description),
    schema: picked?.media.schema
  };
}

function toResponses(document: SpecObject, operation: SpecObject): SpecResponseModel[] {
  return Object.entries<SpecObject>(operation.responses || {}).map(([code, raw]) => {
    const response = dereference(document, raw);
    const picked = pickContent(response.content);
    const namedExample = response.examples ? Object.values(response.examples)[0] : undefined;
    return {
      code,
      description: text(response.description),
      schema: response.schema || picked?.media.schema,
      example: picked?.media.example ?? namedExample
    };
  });
}

export function toOperation(document: SpecObject, path: string, method: string, pathItem: SpecObject): SpecOperationModel {
  const operation: SpecObject = pathItem[method] || {};
  const parameters = collectParameters(document, pathItem, operation);
  const security: SpecObject[] = operation.security || document.security || [];
  return {
    id: `${method.toUpperCase()} ${path}`,
    method: method.toUpperCase(),
    path,
    summary: text(operation.summary),
    description: text(operation.description),
    operationId: text(operation.operationId),
    deprecated: Boolean(operation.deprecated),
    parameters: parameters.filter((parameter) => parameter.in !== 'body').map((parameter) => toParameter(document, parameter)),
    requestBody: toRequestBody(document, operation, parameters),
    responses: toResponses(document, operation),
    security: [...new Set(security.flatMap((requirement) => Object.keys(requirement || {})))]
  };
}
