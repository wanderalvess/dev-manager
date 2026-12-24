import { applyEdits, modify, parse, type ParseError } from 'jsonc-parser';
import type { AssistantStatus } from '../../../shared/assistantConnect';

export const HUB_SERVER_NAME = 'hub-manager';

export interface HubMcpEntry {
  type: 'stdio';
  command: string;
  args: string[];
  env: Record<string, string>;
}

/** Inicia o executável direto: passando pelo `cmd /c`, já houve VS Code que abriu um prompt em vez do launcher. */
export function buildHubEntry(exe: string, script: string, readOnly: boolean): HubMcpEntry {
  return {
    type: 'stdio',
    command: exe,
    args: [script],
    env: { ELECTRON_RUN_AS_NODE: '1', ...(readOnly ? { HUB_MCP_MODE: 'readonly' } : {}) }
  };
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v);
const samePath = (a: unknown, b: string): boolean => typeof a === 'string' && a.replace(/\//g, '\\').toLowerCase() === b.replace(/\//g, '\\').toLowerCase();

/** Lê JSON com comentários e vírgula sobrando, como o VS Code e o IntelliJ aceitam. `null` = não dá para editar com segurança. */
function readRoot(text: string, rootKey: string): { root: Json; servers: Json } | null {
  const clean = text.replace(/^\uFEFF/, '');
  if (!clean.trim()) return { root: {}, servers: {} };
  const errors: ParseError[] = [];
  const root: unknown = parse(clean, errors, { allowTrailingComma: true });
  if (errors.length > 0 || !isObject(root)) return null;
  const servers = root[rootKey] ?? {};
  return isObject(servers) ? { root, servers } : null;
}

export interface HubEntryStatus {
  status: AssistantStatus;
  readOnly: boolean;
  duplicates: string[];
  current?: unknown;
}

export function inspectConfig(text: string, rootKey: string, expected: HubMcpEntry): HubEntryStatus {
  const read = readRoot(text, rootKey);
  if (!read) return { status: 'unreadable', readOnly: false, duplicates: [] };
  const duplicates = Object.entries(read.servers)
    .filter(([name, s]) => name !== HUB_SERVER_NAME && /dev-manager-mcp\.(cmd|mjs)|dev-manager[^"]*src[\\/]+mcp[\\/]+index\.ts/i.test(JSON.stringify(s)))
    .map(([name]) => name);
  const current = read.servers[HUB_SERVER_NAME];
  if (current === undefined) return { status: 'absent', readOnly: false, duplicates };
  if (!isObject(current)) return { status: 'different', readOnly: false, duplicates, current };
  const env = isObject(current.env) ? current.env : {};
  const args = Array.isArray(current.args) ? current.args : [];
  const same = samePath(current.command, expected.command) && args.length === 1 && samePath(args[0], expected.args[0]) && env.ELECTRON_RUN_AS_NODE === '1';
  return { status: same ? 'connected' : 'different', readOnly: env.HUB_MCP_MODE === 'readonly', duplicates, current };
}

/** Põe o Hub no arquivo mexendo só no trecho dele: comentários e os outros servidores ficam como estão. */
export function upsertHubEntry(text: string, rootKey: string, entry: HubMcpEntry): string {
  if (!readRoot(text, rootKey)) throw new Error('O arquivo tem um erro de JSON. Corrija-o antes, para o Hub não estragar os outros servidores.');
  const bom = text.startsWith('\uFEFF') ? '\uFEFF' : '';
  const clean = text.slice(bom.length);
  const base = clean.trim() ? clean : '{}\n';
  const insertSpaces = !/^\t/m.test(base);
  const formattingOptions = { insertSpaces, tabSize: insertSpaces ? 2 : 1, eol: base.includes('\r\n') ? '\r\n' : '\n' };
  return bom + applyEdits(base, modify(base, [rootKey, HUB_SERVER_NAME], entry, { formattingOptions }));
}
