import { rdpOptionsFromFile } from './rdpOptions';
import type { TerminalServer } from './terminalServerTypes';

/** "DOMÍNIO\usuário" vira as duas partes; "usuario@dominio" e nome simples ficam inteiros no usuário. */
export function splitRdpLogin(text: string): { username: string; domain: string } {
  const trimmed = (text ?? '').trim();
  const slash = trimmed.indexOf('\\');
  if (slash <= 0 || slash === trimmed.length - 1 || trimmed.indexOf('\\', slash + 1) !== -1) return { username: trimmed, domain: '' };
  return { username: trimmed.slice(slash + 1).trim(), domain: trimmed.slice(0, slash).trim() };
}

/** "servidor", "servidor:3390" ou "[::1]:3390" em host e porta. Só IPv6 entre colchetes pode levar porta. */
export function parseRdpAddress(text: string): { host: string; port?: number } {
  const trimmed = (text ?? '').trim();
  const bracket = /^\[([^\]]+)\](?::(\d{1,5}))?$/.exec(trimmed);
  if (bracket) return { host: bracket[1], ...(bracket[2] ? { port: Number(bracket[2]) } : {}) };
  const single = /^([^:]+):(\d{1,5})$/.exec(trimmed);
  if (single) return { host: single[1].trim(), port: Number(single[2]) };
  return { host: trimmed };
}

/** O mstsc grava o .rdp em UTF-16 com BOM; arquivos feitos à mão costumam estar em UTF-8. */
export function decodeRdpFile(data: Uint8Array): string {
  if (data.length >= 2 && data[0] === 0xff && data[1] === 0xfe) return new TextDecoder('utf-16le').decode(data.subarray(2));
  if (data.length >= 2 && data[0] === 0xfe && data[1] === 0xff) return new TextDecoder('utf-16be').decode(data.subarray(2));
  return new TextDecoder('utf-8').decode(data).replace(/^\uFEFF/, '');
}

/**
 * Lê um arquivo .rdp e devolve os campos do cadastro. A senha do arquivo ("password 51") é ignorada: ela é cifrada
 * para o usuário do Windows que a gravou e não serve ao Hub. O resultado ainda passa pela validação ao salvar.
 */
export function parseRdpFile(text: string, fallbackName = ''): Partial<TerminalServer> {
  const values = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = /^([^:]+):[a-z]:(.*)$/i.exec(line.trim());
    if (match) values.set(match[1].trim().toLowerCase(), match[2].trim());
  }
  const address = parseRdpAddress(values.get('full address') ?? '');
  const login = splitRdpLogin(values.get('username') ?? '');
  const serverPort = Number(values.get('server port'));
  const port = address.port ?? (Number.isInteger(serverPort) && serverPort > 0 ? serverPort : undefined);
  return {
    name: fallbackName.trim() || address.host,
    host: address.host,
    port,
    username: login.username || undefined,
    domain: login.domain || (values.get('domain') ?? '').trim() || undefined,
    options: rdpOptionsFromFile(values)
  };
}
