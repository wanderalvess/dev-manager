import { isUtf8 } from 'buffer';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import type { AddressInfo } from 'net';
import path from 'path';
import { normalizeLogPartName } from '../../../shared/testCompleteParser';
import { decodeMhtBytes, type MhtPartRange } from './mhtTextReader';
import { checkLogFile, readMhtFile, TestCompleteLogError } from './testCompleteLogReader';

const HOST = '127.0.0.1';
const TEXT_TYPES: Record<string, string> = {
  '.htm': 'text/html',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.xml': 'text/xml',
  '.xsl': 'text/xml',
  '.txt': 'text/plain',
  '.log': 'text/plain'
};
/**
 * O log traz scripts, que o navegador executa. O `sandbox` tira da página a origem própria (sem cookies nem dados de outros
 * serviços em 127.0.0.1), e as outras regras só deixam carregar o que está no próprio log.
 */
const PAGE_POLICY = [
  'sandbox allow-scripts allow-popups allow-modals allow-downloads',
  "default-src 'self' 'unsafe-inline' data:",
  // O visualizador do TestComplete usa eval ao montar a tabela de mensagens.
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "form-action 'none'",
  "base-uri 'none'"
].join('; ');

interface OpenLog {
  filePath: string;
  size: number;
  mtimeMs: number;
  parts: Map<string, MhtPartRange>;
  /** Nome da página do log, por onde o navegador começa. */
  index: string;
  /** Endereço que o TestComplete grava antes do nome das partes, como `http://localhost/`. */
  base: string;
}

type LogStats = Pick<fs.Stats, 'size' | 'mtimeMs'>;
const isSameFile = (log: OpenLog, stats: LogStats) => log.size === stats.size && log.mtimeMs === stats.mtimeMs;

async function readLogIndex(filePath: string, { size, mtimeMs }: LogStats): Promise<OpenLog> {
  const { ranges } = await readMhtFile(filePath, () => null);
  const page = ranges.find((range) => /^text\/html\b/i.test(range.type));
  if (!page) throw new TestCompleteLogError('not-a-log', 'Este .mht não traz a página do log. Exporte de novo no TestComplete em File › Export Log.');
  const parts = new Map<string, MhtPartRange>();
  for (const range of ranges) {
    const name = normalizeLogPartName(range.location);
    if (!parts.has(name)) parts.set(name, range);
  }
  const base = /^[a-z][a-z0-9+.-]*:\/\/[^/]+\//i.exec(page.location)?.[0] ?? '';
  return { filePath, size, mtimeMs, parts, index: normalizeLogPartName(page.location), base };
}

/** null quando o arquivo mudou ou sumiu depois de aberto: as posições guardadas não valem mais. */
async function readPart(log: OpenLog, { start, end, encoding }: MhtPartRange): Promise<Buffer | null> {
  const file = await fs.promises.open(log.filePath, 'r').catch(() => null);
  if (!file) return null;
  try {
    if (!isSameFile(log, await file.stat())) return null;
    const { buffer, bytesRead } = await file.read(Buffer.alloc(end - start), 0, end - start, start);
    // A quebra de linha antes do separador pertence a ele, e não à parte.
    const tail = /\r?\n$/.exec(buffer.toString('latin1', Math.max(0, bytesRead - 2), bytesRead))?.[0].length ?? 0;
    return decodeMhtBytes(buffer.subarray(0, bytesRead - tail), encoding);
  } finally {
    await file.close();
  }
}

/** Troca o endereço gravado no log pelo do Hub, só onde ele aponta para uma parte: uma mensagem pode citar o mesmo endereço. */
function pointToHub(text: string, log: OpenLog, address: string): string {
  if (!log.base) return text;
  return text
    .split(log.base)
    .map((piece, i) => {
      if (i === 0) return piece;
      const name = /^[^"'<>\\]*/.exec(piece)?.[0] ?? '';
      return (log.parts.has(normalizeLogPartName(name)) ? address : log.base) + piece;
    })
    .join('');
}

/** "Abrir log completo": serve as partes do `.mht` para o navegador, que não executa os scripts de um `.mht` aberto direto. */
export class TestCompleteLogViewer {
  private readonly logs = new Map<string, OpenLog>();
  private server: Promise<http.Server> | null = null;

  /** Devolve o endereço do log. A chave no caminho impede outra página do navegador de encontrá-lo. */
  async open(filePath: string): Promise<string> {
    const stats = await checkLogFile(filePath);
    const opened = [...this.logs].find(([, log]) => log.filePath === filePath && isSameFile(log, stats));
    const [key, log] = opened ?? [crypto.randomBytes(18).toString('base64url'), await readLogIndex(filePath, stats)];
    this.logs.set(key, log);
    return `${await this.start()}/${key}/${encodeURI(log.index)}`;
  }

  async close(): Promise<void> {
    const server = await this.server?.catch(() => null);
    this.server = null;
    this.logs.clear();
    if (!server) return;
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }

  private async start(): Promise<string> {
    this.server ??= new Promise<http.Server>((resolve, reject) => {
      const server = http.createServer((req, res) => void this.handle(req, res));
      server.once('error', reject);
      server.listen(0, HOST, () => resolve(server));
    }).catch((err) => {
      this.server = null;
      throw err;
    });
    return `http://${HOST}:${((await this.server).address() as AddressInfo).port}`;
  }

  private async handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    try {
      const host = `${HOST}:${req.socket.localPort}`;
      // Um site que resolva o próprio domínio para 127.0.0.1 chega aqui com outro Host.
      if (req.headers.host !== host) return sendMessage(res, 403, 'Acesso negado.');
      if (req.method !== 'GET') return sendMessage(res, 405, 'Método não permitido.');
      const [key, ...rest] = new URL(req.url ?? '/', `http://${host}`).pathname.slice(1).split('/');
      const name = normalizeLogPartName(rest.join('/'));
      const log = this.logs.get(key);
      const part = log?.parts.get(name);
      if (!log || !part) return sendMessage(res, 404, 'Esta parte não está no log.');
      const content = await readPart(log, part);
      if (!content) return sendMessage(res, 410, 'O arquivo do log mudou ou saiu do lugar. Abra de novo pelo Hub.');
      sendPart(res, name, part, content, (text) => pointToHub(text, log, `http://${host}/${key}/`));
    } catch (err) {
      console.warn('[TestCompleteLogViewer] Falha ao ler uma parte do log:', err);
      if (!res.headersSent) sendMessage(res, 500, 'Não foi possível ler esta parte do log.');
    }
  }
}

function send(res: http.ServerResponse, code: number, body: Buffer | string, type: string): void {
  res.writeHead(code, {
    'Content-Type': type,
    'Content-Security-Policy': PAGE_POLICY,
    // A página não tem origem própria, e o visualizador lê os anexos de texto por XMLHttpRequest.
    'Access-Control-Allow-Origin': 'null',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

const sendMessage = (res: http.ServerResponse, code: number, text: string) => send(res, code, text, 'text/plain; charset=utf-8');

function sendPart(res: http.ServerResponse, name: string, part: MhtPartRange, content: Buffer, rewrite: (text: string) => string): void {
  const textType = TEXT_TYPES[path.extname(name)];
  if (!textType) return send(res, 200, content, /^image\/[\w.+-]+/i.exec(part.type)?.[0] ?? 'application/octet-stream');
  const text = new TextDecoder(isUtf8(content) ? 'utf-8' : 'windows-1252').decode(content);
  send(res, 200, rewrite(text), `${textType}; charset=utf-8`);
}
