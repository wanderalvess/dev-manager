import type { HttpAuthConfig, HttpKeyValueItem, HttpMethod, HttpRequestItem } from '../../../../shared/types';
import type { SpecOperationModel, SpecParameter, SpecSecurityScheme } from './specTypes';

export interface SpecRequestInput {
  server: string;
  operation: SpecOperationModel;
  schemes: SpecSecurityScheme[];
  /** Valores dos parâmetros, pela chave de `parameterKey`. */
  values: Record<string, string>;
  body: string;
  /** Valores informados no botão Authorize, pela chave da definição de segurança. */
  authValues: Record<string, string>;
}

export const parameterKey = (parameter: SpecParameter): string => `${parameter.in}:${parameter.name}`;

/** Valor com que o campo nasce: o `default` da especificação; obrigatório sem default usa o exemplo. */
export function initialValues(operation: SpecOperationModel): Record<string, string> {
  const values: Record<string, string> = {};
  for (const parameter of operation.parameters) {
    const value = parameter.defaultValue ?? (parameter.required ? parameter.example : undefined);
    if (value !== undefined) values[parameterKey(parameter)] = value;
  }
  return values;
}

export function missingRequired(operation: SpecOperationModel, values: Record<string, string>, body: string): string[] {
  const missing = operation.parameters
    .filter((parameter) => parameter.required && !values[parameterKey(parameter)]?.trim())
    .map((parameter) => parameter.name);
  if (operation.requestBody?.required && !body.trim()) missing.push('corpo');
  return missing;
}

/** Mantém `{{variavel}}` legível para o API Studio resolver no envio. */
const encodePathValue = (value: string): string => (value.includes('{{') ? value : encodeURIComponent(value));

/** O host inteiro vem da variável: `http://{{host}}:{{port}}@outro.com` não passa. */
const ENVIRONMENT_ORIGIN = /^https?:\/\/\{\{host\}\}(:(\{\{port\}\}|\d+))?(\/|$)/;

/**
 * O token do ambiente só vai sozinho para um servidor montado com variáveis do próprio ambiente: uma especificação
 * colada de fora pode declarar qualquer `host`, e o token não pode ir para lá sem a pessoa informar.
 */
export function usesEnvironmentToken(input: SpecRequestInput): boolean {
  if (!ENVIRONMENT_ORIGIN.test(input.server.trim())) return false;
  return input.operation.security.some((key) => {
    if (input.authValues[key]) return false;
    const scheme = input.schemes.find((candidate) => candidate.key === key);
    if (!scheme) return false;
    return scheme.type === 'bearer' || (scheme.type === 'apiKey' && scheme.name.toLowerCase() === 'authorization');
  });
}

export function buildSpecRequest(input: SpecRequestInput): HttpRequestItem {
  const { operation, schemes, values, authValues } = input;
  const params: HttpKeyValueItem[] = [];
  const headers: HttpKeyValueItem[] = [];
  const formData: HttpKeyValueItem[] = [];
  const add = (list: HttpKeyValueItem[], key: string, value: string) =>
    list.push({ id: `${list.length}-${key}`, key, value, enabled: true });

  let path = operation.path.startsWith('/') ? operation.path : `/${operation.path}`;
  for (const parameter of operation.parameters) {
    const value = values[parameterKey(parameter)] ?? '';
    if (parameter.in === 'path') path = path.split(`{${parameter.name}}`).join(value ? encodePathValue(value) : `{${parameter.name}}`);
    else if (value === '') continue;
    else if (parameter.in === 'query') add(params, parameter.name, value);
    else if (parameter.in === 'header') add(headers, parameter.name, value);
    else if (parameter.in === 'formData') add(formData, parameter.name, value);
  }

  let auth: HttpAuthConfig = { type: usesEnvironmentToken(input) ? 'winthor-auth' : 'none' };
  for (const key of operation.security) {
    const value = authValues[key]?.trim();
    const scheme = schemes.find((candidate) => candidate.key === key);
    if (!value || !scheme) continue;
    if (scheme.type === 'apiKey') add(scheme.in === 'query' ? params : headers, scheme.name, value);
    else if (scheme.type === 'basic') {
      const [username, ...rest] = value.split(':');
      auth = { type: 'basic', username, password: rest.join(':') };
    } else add(headers, 'Authorization', `Bearer ${value.replace(/^bearer\s+/i, '')}`);
  }

  const hasBody = Boolean(operation.requestBody && input.body.trim());
  if (hasBody) add(headers, 'Content-Type', operation.requestBody!.contentType);

  return {
    id: 'swagger-try',
    name: operation.summary || operation.id,
    method: operation.method as HttpMethod,
    url: `${input.server.trim().replace(/\/+$/, '')}${path}`,
    params,
    headers,
    body: hasBody
      ? { mode: 'raw-json', raw: input.body }
      : formData.length
        ? { mode: 'form-urlencoded', formData }
        : { mode: 'none' },
    auth
  };
}
