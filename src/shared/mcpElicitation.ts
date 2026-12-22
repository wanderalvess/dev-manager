/** Pedido de confirmação que um servidor MCP faz ao usuário (elicitação): regras puras do formulário. */

export type McpElicitationValue = string | number | boolean | string[];

export interface McpElicitationField {
  name: string;
  label: string;
  description?: string;
  kind: 'text' | 'number' | 'boolean' | 'choice' | 'multi';
  required: boolean;
  options: { value: string; label: string }[];
}

export interface McpElicitationRequest {
  requestId: string;
  serverId: string;
  serverName: string;
  message: string;
  fields: McpElicitationField[];
}

/** `accept` = formulário enviado; `decline` = recusado; `cancel` = fechado sem resposta. */
export interface McpElicitationAnswer {
  action: 'accept' | 'decline' | 'cancel';
  content?: Record<string, McpElicitationValue>;
}

export const MCP_ELICITATION_EVENT = 'qa-mcp:elicitation';
/** O pedido não vale mais (o servidor desistiu ou o tempo acabou): a tela fecha o diálogo. */
export const MCP_ELICITATION_CLOSED_EVENT = 'qa-mcp:elicitation-closed';

type Raw = Record<string, unknown>;
const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined);

function optionsOf(def: Raw): McpElicitationField['options'] {
  const titled = (def.oneOf ?? def.anyOf) as unknown;
  if (Array.isArray(titled)) {
    return titled.filter((o): o is Raw => !!o && typeof (o as Raw).const === 'string').map((o) => ({ value: o.const as string, label: text(o.title) ?? (o.const as string) }));
  }
  if (!Array.isArray(def.enum)) return [];
  const names = Array.isArray(def.enumNames) ? def.enumNames : [];
  return def.enum.filter((v): v is string => typeof v === 'string').map((value, i) => ({ value, label: text(names[i]) ?? value }));
}

/** Campos do `requestedSchema` do MCP. Valor padrão sugerido pelo servidor é ignorado: numa autorização, quem escolhe é a pessoa. */
export function parseElicitationFields(schema: unknown): McpElicitationField[] {
  const root = (schema ?? {}) as Raw;
  const props = (root.properties ?? {}) as Record<string, Raw>;
  const required = Array.isArray(root.required) ? root.required : [];
  return Object.entries(props).map(([name, def]) => {
    const isMulti = def.type === 'array';
    const options = optionsOf(isMulti ? ((def.items ?? {}) as Raw) : def);
    const kind = isMulti ? 'multi' : options.length ? 'choice' : def.type === 'boolean' ? 'boolean' : def.type === 'number' || def.type === 'integer' ? 'number' : 'text';
    return { name, label: text(def.title) ?? name, description: text(def.description), kind, required: required.includes(name), options };
  });
}

/** Monta a resposta com os tipos que o servidor espera. `missing` lista os rótulos que impedem o envio. */
export function buildElicitationContent(
  fields: readonly McpElicitationField[],
  values: Readonly<Record<string, McpElicitationValue | undefined>>
): { content: Record<string, McpElicitationValue>; missing: string[] } {
  const content: Record<string, McpElicitationValue> = {};
  const missing: string[] = [];
  for (const f of fields) {
    const v = values[f.name];
    const empty = v === undefined || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && v.length === 0);
    if (empty) {
      if (f.required) missing.push(f.label);
      continue;
    }
    if (f.kind === 'number') {
      const n = Number(v);
      if (Number.isFinite(n)) content[f.name] = n;
      else missing.push(f.label);
    } else content[f.name] = v;
  }
  return { content, missing };
}

/** Resposta vinda da tela: qualquer coisa fora do formato vira cancelamento, nunca aceite. */
export function sanitizeElicitationAnswer(raw: unknown): McpElicitationAnswer {
  const v = (raw ?? {}) as Raw;
  if (v.action === 'decline') return { action: 'decline' };
  if (v.action !== 'accept') return { action: 'cancel' };
  const content: Record<string, McpElicitationValue> = {};
  for (const [k, val] of Object.entries((v.content ?? {}) as Raw)) {
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') content[k] = val;
    else if (Array.isArray(val) && val.every((i) => typeof i === 'string')) content[k] = val as string[];
  }
  return { action: 'accept', content };
}
