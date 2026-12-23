import { HTTP_METHODS } from './specOperations';
import { dereference, resolveRef } from './specSchema';
import type { SpecIssue, SpecObject } from './specTypes';

const MAX_ISSUES = 100;

const error = (message: string, path?: string): SpecIssue => ({ severity: 'error', message, path });

function checkRefs(document: SpecObject, issues: SpecIssue[]): void {
  const visited = new Set<object>();
  const walk = (node: unknown, path: string) => {
    if (!node || typeof node !== 'object' || visited.has(node)) return;
    visited.add(node);
    for (const [key, value] of Object.entries(node as SpecObject)) {
      const childPath = path ? `${path}.${key}` : key;
      // `example` é dado livre: um "$ref" ali dentro não é uma referência da especificação.
      if (key === 'example' || key === 'examples') continue;
      if (key !== '$ref' || typeof value !== 'string') walk(value, childPath);
      else if (!value.startsWith('#/')) {
        issues.push({ severity: 'warning', message: `Referência externa não é carregada: ${value}`, path: childPath });
      } else if (!resolveRef(document, value)) issues.push(error(`Referência não encontrada: ${value}`, childPath));
    }
  };
  walk(document, '');
}

function checkOperations(document: SpecObject, issues: SpecIssue[]): void {
  const operationIds = new Map<string, string>();
  const schemes = document.securityDefinitions || document.components?.securitySchemes || {};
  for (const [path, pathItem] of Object.entries<SpecObject>(document.paths || {})) {
    if (path.startsWith('x-')) continue;
    if (!path.startsWith('/')) issues.push(error('O caminho precisa começar com "/".', `paths.${path}`));
    const templated = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
    for (const method of HTTP_METHODS) {
      const operation = pathItem?.[method];
      if (!operation) continue;
      const where = `paths.${path}.${method}`;
      if (!operation.responses || !Object.keys(operation.responses).length) {
        issues.push(error('A operação não declara nenhuma resposta ("responses").', where));
      }
      const id = operation.operationId;
      if (id) {
        if (operationIds.has(id)) issues.push(error(`operationId "${id}" repetido (já usado em ${operationIds.get(id)}).`, where));
        else operationIds.set(id, where);
      }
      const inPath = [...(pathItem.parameters || []), ...(operation.parameters || [])]
        .map((parameter: SpecObject) => dereference(document, parameter))
        .filter((parameter) => parameter.in === 'path');
      for (const name of templated) {
        if (!inPath.some((parameter) => parameter.name === name)) {
          issues.push(error(`"{${name}}" está no caminho, mas não há parâmetro "in: path" com esse nome.`, where));
        }
      }
      for (const parameter of inPath) {
        if (!templated.includes(parameter.name)) {
          issues.push(error(`Parâmetro de caminho "${parameter.name}" não aparece no caminho.`, where));
        } else if (!parameter.required) {
          issues.push(error(`Parâmetro de caminho "${parameter.name}" precisa ter "required: true".`, where));
        }
      }
      for (const requirement of operation.security || []) {
        for (const key of Object.keys(requirement || {})) {
          if (!schemes[key]) issues.push(error(`Segurança "${key}" não foi definida.`, where));
        }
      }
    }
  }
}

/** Conferência das regras que mais quebram na prática. Não é o validador completo do JSON Schema da OpenAPI. */
export function validateSpec(document: SpecObject): SpecIssue[] {
  const issues: SpecIssue[] = [];
  const isSwagger = String(document.swagger) === '2.0';
  const isOpenApi = typeof document.openapi === 'string' && document.openapi.startsWith('3.');
  if (!isSwagger && !isOpenApi) issues.push(error('Informe "swagger": "2.0" ou "openapi": "3.x".'));
  if (!document.info?.title) issues.push(error('Falta "info.title".', 'info'));
  if (!document.info?.version) issues.push(error('Falta "info.version".', 'info'));
  if (!document.paths && !document.webhooks && !document.components) issues.push(error('Falta "paths".'));
  checkOperations(document, issues);
  checkRefs(document, issues);
  return issues.slice(0, MAX_ISSUES);
}
