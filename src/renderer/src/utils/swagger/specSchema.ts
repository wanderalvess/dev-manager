import type { SpecObject } from './specTypes';

const MAX_DEPTH = 8;

export interface SchemaProperty {
  name: string;
  required: boolean;
  schema: SpecObject;
}

/** Segue um `$ref` local (`#/definitions/X`). Referência externa ou inexistente devolve undefined. */
export function resolveRef(document: SpecObject, ref: string): SpecObject | undefined {
  if (!ref.startsWith('#/')) return undefined;
  let node: any = document;
  for (const raw of ref.slice(2).split('/')) {
    const key = raw.replace(/~1/g, '/').replace(/~0/g, '~');
    if (!node || typeof node !== 'object' || !Object.prototype.hasOwnProperty.call(node, key)) return undefined;
    node = node[key];
  }
  return node && typeof node === 'object' ? node : undefined;
}

export const refName = (ref: string): string => ref.slice(ref.lastIndexOf('/') + 1);

export function dereference(document: SpecObject, value: any): SpecObject {
  const seen = new Set<string>();
  let node = value;
  while (node?.$ref && typeof node.$ref === 'string' && !seen.has(node.$ref)) {
    seen.add(node.$ref);
    node = resolveRef(document, node.$ref);
  }
  return node && typeof node === 'object' ? node : {};
}

export function schemaTypeLabel(document: SpecObject, schema: SpecObject | undefined, depth = 0): string {
  if (!schema) return 'sem tipo';
  if (typeof schema.$ref === 'string') return refName(schema.$ref);
  if (schema.type === 'array') return `${depth < MAX_DEPTH ? schemaTypeLabel(document, schema.items, depth + 1) : 'array'}[]`;
  const type = Array.isArray(schema.type) ? schema.type.join(' | ') : schema.type;
  if (!type) return schema.properties || schema.allOf ? 'object' : 'sem tipo';
  return schema.format ? `${type} (${schema.format})` : String(type);
}

/** Propriedades de um objeto, juntando as partes de um `allOf`. */
export function schemaProperties(document: SpecObject, schema: SpecObject | undefined, depth = 0): SchemaProperty[] {
  const node = dereference(document, schema);
  const required: string[] = Array.isArray(node.required) ? node.required : [];
  const own = Object.entries<SpecObject>(node.properties || {}).map(([name, value]) => ({
    name,
    required: required.includes(name),
    schema: value || {}
  }));
  const inherited =
    depth < MAX_DEPTH && Array.isArray(node.allOf)
      ? node.allOf.flatMap((part: SpecObject) => schemaProperties(document, part, depth + 1))
      : [];
  return [...inherited, ...own];
}

function primitiveExample(schema: SpecObject): unknown {
  if (Array.isArray(schema.enum) && schema.enum.length) return schema.enum[0];
  const type = Array.isArray(schema.type) ? schema.type[0] : schema.type;
  if (type === 'integer' || type === 'number') return 0;
  if (type === 'boolean') return true;
  if (type === 'string') {
    if (schema.format === 'date-time') return '2024-01-01T00:00:00Z';
    if (schema.format === 'date') return '2024-01-01';
    return 'string';
  }
  return {};
}

/** Valor de exemplo de um schema, como o "Example Value" do Swagger UI. `seen` corta referências circulares. */
export function exampleFromSchema(document: SpecObject, schema: SpecObject | undefined, seen: string[] = []): unknown {
  if (!schema) return undefined;
  if (typeof schema.$ref === 'string') {
    if (seen.includes(schema.$ref) || seen.length >= MAX_DEPTH) return {};
    const target = resolveRef(document, schema.$ref);
    return target ? exampleFromSchema(document, target, [...seen, schema.$ref]) : {};
  }
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (schema.type === 'array') {
    const item = exampleFromSchema(document, schema.items, seen);
    return item === undefined ? [] : [item];
  }
  const composed = schema.oneOf || schema.anyOf;
  if (Array.isArray(composed) && composed.length) return exampleFromSchema(document, composed[0], seen);
  if (schema.properties || schema.allOf) {
    const result: SpecObject = {};
    if (Array.isArray(schema.allOf) && seen.length < MAX_DEPTH) {
      for (const part of schema.allOf) Object.assign(result, exampleFromSchema(document, part, [...seen, 'allOf']));
    }
    for (const [name, value] of Object.entries<SpecObject>(schema.properties || {})) {
      result[name] = exampleFromSchema(document, value, seen);
    }
    return result;
  }
  return primitiveExample(schema);
}
