import { splitRdpLogin } from './rdpFile';
import { normalizeRdpOptions, rdpOptionLines } from './rdpOptions';
import type { TerminalServer, TerminalServerGroup } from './terminalServerTypes';

export const DEFAULT_RDP_PORT = 3389;
export const UNGROUPED_ID = '';

const HOST = /^[A-Za-z0-9]([A-Za-z0-9._-]{0,251}[A-Za-z0-9])?$|^\[?[0-9A-Fa-f:]{2,45}\]?$/;
// Aspas, barras e curingas não entram em usuário nem domínio
const FORBIDDEN_IN_LOGIN = /["/\\:*?<>|]/;

/** Caracteres de controle (quebra de linha, nulo...): numa linha do .rdp injetariam outras linhas. */
export function hasControlChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

const isValidLoginPart = (text: string) => text.length >= 1 && text.length <= 104 && !hasControlChars(text) && !FORBIDDEN_IN_LOGIN.test(text);

export function isValidRdpHost(host: string): boolean {
  return HOST.test((host || '').trim());
}

export function isValidRdpPort(port: unknown): port is number {
  return Number.isInteger(port) && (port as number) >= 1 && (port as number) <= 65535;
}

export type ServerInputResult = { ok: true; server: TerminalServer } | { ok: false; error: string };

/** Valida e limpa o servidor vindo da tela, da API REST ou de import. */
export function normalizeServerInput(input: Partial<TerminalServer>): ServerInputResult {
  const name = (input.name ?? '').trim();
  const host = (input.host ?? '').trim();
  if (!name) return { ok: false, error: 'Informe o nome do servidor.' };
  if (name.length > 120 || hasControlChars(name)) return { ok: false, error: 'Nome inválido.' };
  if (!isValidRdpHost(host)) return { ok: false, error: 'Servidor inválido: use o nome DNS ou o IP, sem espaços nem porta (a porta é outro campo).' };
  const port = input.port === undefined || input.port === null || (input.port as unknown) === '' ? undefined : Number(input.port);
  if (port !== undefined && !isValidRdpPort(port)) return { ok: false, error: 'Porta inválida (1 a 65535).' };
  // "DOMÍNIO\usuário" colado no campo do usuário vira as duas partes (o domínio informado à parte tem prioridade)
  const login = splitRdpLogin(input.username ?? '');
  const username = login.username;
  const domain = (input.domain ?? '').trim() || login.domain;
  if (username && !isValidLoginPart(username)) return { ok: false, error: 'Usuário inválido.' };
  if (domain && !isValidLoginPart(domain)) return { ok: false, error: 'Domínio inválido.' };
  const password = input.password ?? '';
  if (hasControlChars(password)) return { ok: false, error: 'A senha não pode ter quebra de linha.' };
  const notes = (input.notes ?? '').trim().slice(0, 500);
  return {
    ok: true,
    server: {
      id: input.id || '',
      name,
      host,
      port: port && port !== DEFAULT_RDP_PORT ? port : undefined,
      username: username || undefined,
      domain: domain || undefined,
      password: password || undefined,
      groupId: input.groupId || undefined,
      notes: notes || undefined,
      options: normalizeRdpOptions(input.options)
    }
  };
}

/** Endereço no formato do mstsc (host ou host:porta; IPv6 entre colchetes). */
export function rdpAddress(server: Pick<TerminalServer, 'host' | 'port'>): string {
  const host = server.host.includes(':') && !server.host.startsWith('[') ? `[${server.host}]` : server.host;
  return server.port && server.port !== DEFAULT_RDP_PORT ? `${host}:${server.port}` : host;
}

/** Usuário como o Windows espera: DOMÍNIO\usuário, ou só o usuário. */
export function rdpUserName(server: Pick<TerminalServer, 'username' | 'domain'>): string {
  if (!server.username) return '';
  return server.domain ? `${server.domain}\\${server.username}` : server.username;
}

/** Alvo da credencial do Windows (cmdkey) que o mstsc procura ao conectar. */
export function credentialTarget(server: Pick<TerminalServer, 'host'>): string {
  return `TERMSRV/${server.host.replace(/^\[|\]$/g, '')}`;
}

/**
 * Conteúdo do arquivo .rdp. A senha nunca entra aqui (vai pelo cofre de credenciais do Windows). A reconexão
 * automática é o que evita a sessão ficar travada quando o PC volta da suspensão.
 */
export function buildRdpFileContent(server: TerminalServer): string {
  const user = rdpUserName(server);
  const lines = [
    `full address:s:${rdpAddress(server)}`,
    ...(user ? [`username:s:${user}`] : []),
    'prompt for credentials:i:0',
    'promptcredentialonce:i:1',
    'autoreconnection enabled:i:1',
    'autoreconnect max retries:i:20',
    ...rdpOptionLines(server.options),
    'screen mode id:i:1',
    'smart sizing:i:1',
    'session bpp:i:32'
  ];
  return lines.join('\r\n') + '\r\n';
}

export interface ServerGroupView {
  group: TerminalServerGroup | null;
  servers: TerminalServer[];
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });

/** Filtra por nome, servidor, usuário ou notas (sem distinguir caixa nem acento). */
export function searchServers(servers: TerminalServer[], query: string): TerminalServer[] {
  const q = fold(query);
  if (!q) return servers;
  return servers.filter((s) => fold([s.name, s.host, s.username, s.domain, s.notes].filter(Boolean).join(' ')).includes(q));
}

function fold(text: string): string {
  return (text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Grupos em ordem alfabética, com seus servidores; "Sem grupo" por último e só se tiver servidor. */
export function groupServers(servers: TerminalServer[], groups: TerminalServerGroup[]): ServerGroupView[] {
  const known = new Set(groups.map((g) => g.id));
  const views: ServerGroupView[] = [...groups].sort(byName).map((group) => ({
    group,
    servers: servers.filter((s) => s.groupId === group.id).sort(byName)
  }));
  const loose = servers.filter((s) => !s.groupId || !known.has(s.groupId)).sort(byName);
  if (loose.length > 0) views.push({ group: null, servers: loose });
  return views;
}
