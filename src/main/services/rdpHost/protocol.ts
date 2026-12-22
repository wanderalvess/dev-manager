import { rdpOptionCodes, type TerminalServerOptions } from '../../../shared/rdpOptions';
import type { RdpBounds } from '../../../shared/types';

/**
 * Protocolo de linhas com o auxiliar `RdpHost.exe` (native/rdp-host/RdpHost.cs): comandos no stdin e eventos no
 * stdout, campos separados por TAB. Texto livre (host, usuário, senha, mensagens) vai em Base64 para a linha nunca
 * quebrar e a senha nunca aparecer em argumento de processo nem em log.
 */

export type HostEvent =
  | { kind: 'ready' }
  | { kind: 'state'; state: 'connecting' | 'connected' | 'disconnected' }
  | { kind: 'disconnected'; code: number; extended: number; text: string }
  | { kind: 'error'; message: string };

/** Códigos de desconexão do Windows que são fim por escolha: 1 = local, 2 = logoff na sessão, 3 = encerrada pelo servidor. */
const NORMAL_END_CODES = new Set([1, 2, 3]);
export const isNormalEnd = (code: number): boolean => NORMAL_END_CODES.has(code);

const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64');
const fromB64 = (text: string | undefined) => Buffer.from(text ?? '', 'base64').toString('utf8');

const toInt = (value: number, min: number, max: number) => {
  const n = Number.isFinite(value) ? Math.round(value) : min;
  return Math.min(max, Math.max(min, n));
};

/** Tamanho da área remota: múltiplo de 4 (exigência do RDP), entre 640x480 e 8192x8192. */
export function desktopSize(bounds: Pick<RdpBounds, 'width' | 'height'> | null): { width: number; height: number } {
  if (!bounds) return { width: 1280, height: 800 };
  return {
    width: Math.floor(toInt(bounds.width, 640, 8192) / 4) * 4,
    height: Math.floor(toInt(bounds.height, 480, 8192) / 4) * 4
  };
}

export interface ConnectParams {
  host: string;
  port: number;
  user: string;
  domain: string;
  password: string;
  width: number;
  height: number;
  options?: TerminalServerOptions;
}

/** Ordem fixa lida pelo auxiliar: área de transferência, impressoras, unidades, áudio, teclado, autenticação. */
function optionFields(options: TerminalServerOptions | undefined): number[] {
  const c = rdpOptionCodes(options);
  return [c.clipboard, c.printers, c.drives, c.audio, c.keyboard, c.authentication];
}

export function connectCommand(p: ConnectParams): string {
  return ['connect', b64(p.host), String(toInt(p.port, 1, 65535)), b64(p.user), b64(p.domain), b64(p.password), p.width, p.height, ...optionFields(p.options)].join('\t') + '\n';
}

/** Posição e tamanho em pixels físicos, a partir do canto da área útil da janela do Hub. */
export function boundsCommand(bounds: RdpBounds, visible: boolean): string {
  const v = (n: number, min: number) => toInt(n, min, 100_000);
  return ['bounds', v(bounds.x, -100_000), v(bounds.y, -100_000), v(bounds.width, 1), v(bounds.height, 1), visible ? '1' : '0'].join('\t') + '\n';
}

export const simpleCommand = (name: 'reconnect' | 'disconnect' | 'focus' | 'exit'): string => `${name}\n`;

export function parseHostEvent(line: string): HostEvent | null {
  const p = line.replace(/\r$/, '').split('\t');
  switch (p[0]) {
    case 'ready':
      return { kind: 'ready' };
    case 'state':
      return p[1] === 'connecting' || p[1] === 'connected' || p[1] === 'disconnected' ? { kind: 'state', state: p[1] } : null;
    case 'disconnected':
      return { kind: 'disconnected', code: Number(p[1]) || 0, extended: Number(p[2]) || 0, text: fromB64(p[3]).trim() };
    case 'error':
      return { kind: 'error', message: fromB64(p[1]).trim() };
    default:
      return null;
  }
}

/** Junta pedaços do stdout e devolve só as linhas completas. */
export class LineBuffer {
  private rest = '';

  push(chunk: Buffer | string): string[] {
    this.rest += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
    const lines = this.rest.split('\n');
    this.rest = lines.pop() ?? '';
    return lines.filter((l) => l.trim().length > 0);
  }
}

/** Texto para quando o Windows não devolve descrição do motivo. */
export function fallbackReason(code: number): string {
  if (code === 1) return 'Você desconectou a sessão.';
  if (code === 2) return 'A sessão foi encerrada (logoff).';
  if (code === 3) return 'A sessão foi encerrada pelo servidor.';
  return `A conexão foi encerrada (código ${code}).`;
}
