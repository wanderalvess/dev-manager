import { HTTP_METHODS, toOperation } from './specOperations';
import type { SpecModel, SpecObject, SpecSecurityScheme, SpecTagGroup } from './specTypes';

/** Host usado quando a especificação não diz qual é: as variáveis do ambiente escolhido no API Studio. */
export const DEFAULT_ORIGIN = 'http://{{host}}:{{port}}';

const trimSlash = (value: string): string => value.replace(/\/+$/, '');

const leadingSlash = (value: string): string => (value && !value.startsWith('/') ? `/${value}` : value);

const TEMPLATE = /\{\{\s*([\w$-]+)\s*\}\}/g;

/**
 * `{{variavel}}` é resolvido pelo API Studio no envio. Uma especificação colada de fora não pode usar isso para ler o
 * ambiente (ex.: um `default` com `{{TOKEN}}`), então todo texto vindo dela perde o duplo colchete.
 */
function neutralizeTemplates(value: any): any {
  if (typeof value === 'string') return value.replace(TEMPLATE, '{$1}');
  if (Array.isArray(value)) return value.map(neutralizeTemplates);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [neutralizeTemplates(key), neutralizeTemplates(item)]));
}

function serversOf(document: SpecObject): { servers: string[]; basePath: string } {
  if (!document.openapi) {
    const basePath = leadingSlash(trimSlash(String(document.basePath || '')));
    const schemes: string[] = document.schemes?.length ? document.schemes : ['http'];
    const servers = document.host
      ? schemes.map((scheme) => `${scheme}://${document.host}${basePath}`)
      : [`${DEFAULT_ORIGIN}${basePath}`];
    return { servers, basePath };
  }
  const servers = ((document.servers || []) as SpecObject[]).map((server) => {
    const url = String(server.url || '').replace(/\{([^{}]+)\}/g, (match, name) => server.variables?.[name]?.default ?? match);
    return trimSlash(url.startsWith('/') ? `${DEFAULT_ORIGIN}${url}` : url);
  });
  return { servers: servers.length ? servers : [DEFAULT_ORIGIN], basePath: '' };
}

function securitySchemesOf(document: SpecObject): SpecSecurityScheme[] {
  const definitions: SpecObject = document.securityDefinitions || document.components?.securitySchemes || {};
  return Object.entries<SpecObject>(definitions).map(([key, raw]) => {
    let type: SpecSecurityScheme['type'] = 'other';
    if (raw.type === 'apiKey') type = 'apiKey';
    else if (raw.type === 'oauth2') type = 'oauth2';
    else if (raw.type === 'basic' || (raw.type === 'http' && raw.scheme === 'basic')) type = 'basic';
    else if (raw.type === 'http' && String(raw.scheme).toLowerCase() === 'bearer') type = 'bearer';
    return { key, type, name: String(raw.name || ''), in: String(raw.in || ''), description: String(raw.description || '') };
  });
}

function tagGroupsOf(document: SpecObject): SpecTagGroup[] {
  const groups = new Map<string, SpecTagGroup>();
  const ensure = (name: string, description = ''): SpecTagGroup => {
    let group = groups.get(name);
    if (!group) {
      group = { name, description, operations: [] };
      groups.set(name, group);
    }
    return group;
  };
  for (const tag of document.tags || []) ensure(String(tag.name), String(tag.description || ''));
  for (const [path, pathItem] of Object.entries<SpecObject>(document.paths || {})) {
    for (const method of HTTP_METHODS) {
      if (!pathItem?.[method]) continue;
      const operation = toOperation(document, path, method, pathItem);
      const tags: string[] = pathItem[method].tags?.length ? pathItem[method].tags : ['default'];
      for (const tag of tags) ensure(String(tag)).operations.push(operation);
    }
  }
  return [...groups.values()].filter((group) => group.operations.length > 0);
}

export function normalizeSpec(source: SpecObject): SpecModel {
  const document: SpecObject = neutralizeTemplates(source);
  const info: SpecObject = document.info || {};
  const models: SpecObject = document.definitions || document.components?.schemas || {};
  return {
    document,
    versionLabel: document.openapi ? `OpenAPI ${document.openapi}` : `Swagger ${document.swagger ?? '?'}`,
    title: String(info.title || 'Sem título'),
    version: String(info.version || ''),
    description: String(info.description || ''),
    contact: info.contact || {},
    license: info.license || {},
    ...serversOf(document),
    tags: tagGroupsOf(document),
    securitySchemes: securitySchemesOf(document),
    models: Object.entries<SpecObject>(models).map(([name, schema]) => ({ name, schema: schema || {} }))
  };
}
