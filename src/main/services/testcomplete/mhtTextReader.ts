/**
 * Lê as partes de texto de um arquivo MHT (MIME multipart) em pedaços, sem carregar o arquivo inteiro.
 * As imagens ocupam quase todo o tamanho de um log do TestComplete e são descartadas ainda na leitura.
 */

/** Linha de boundary tem até 72 caracteres (RFC 2046): passou disso, é conteúdo e não precisa ser acumulada. */
const MAX_BOUNDARY_LINE = 1024;
const MAX_HEADER_LINE = 1024 * 1024;
const DASH = 45;
const NEWLINE = 10;

export interface MhtPart {
  encoding: string;
  chunks: Buffer[];
}

export interface MhtContents {
  parts: Map<string, MhtPart>;
  /** false quando o arquivo não começa como um MHT. */
  isMultipart: boolean;
  /** false quando falta o fim do arquivo (cópia ou download interrompido). */
  closed: boolean;
}

export class MhtTextReader {
  private readonly contents: MhtContents = { parts: new Map(), isMultipart: false, closed: false };
  private readonly boundaries: string[] = [];
  private state: 'header' | 'body' | 'stop' = 'header';
  private headerLines: string[] = [];
  private current: MhtPart | null = null;
  private line: Buffer[] = [];
  private lineLength = 0;
  /** Início da linha atual já conferido: é conteúdo, e o resto dela segue direto. */
  private insideContentLine = false;

  /** `wanted` recebe o Content-Location e devolve o nome com que a parte será guardada, ou null para descartar. */
  constructor(private readonly wanted: (location: string) => string | null) {}

  push(chunk: Buffer): void {
    let from = 0;
    while (from < chunk.length && this.state !== 'stop') {
      const newline = chunk.indexOf(NEWLINE, from);
      const to = newline < 0 ? chunk.length : newline + 1;
      this.addSegment(chunk.subarray(from, to), newline >= 0);
      from = to;
    }
  }

  finish(): MhtContents {
    if (this.lineLength > 0) this.endLine(true);
    return this.contents;
  }

  private addSegment(segment: Buffer, complete: boolean): void {
    if (this.state === 'body' && (this.insideContentLine || (this.lineLength === 0 && segment[0] !== DASH))) {
      this.keep(segment);
      this.insideContentLine = !complete;
      return;
    }
    this.line.push(segment);
    this.lineLength += segment.length;
    if (complete) this.endLine(true);
    else if (this.state === 'body' && this.lineLength > MAX_BOUNDARY_LINE) this.endLine(false);
    else if (this.lineLength > MAX_HEADER_LINE) this.state = 'stop';
  }

  private endLine(complete: boolean): void {
    const line = this.line.length === 1 ? this.line[0] : Buffer.concat(this.line);
    this.line = [];
    this.lineLength = 0;
    if (this.state === 'header') return this.addHeaderLine(line.toString('utf-8').trimEnd());
    if (complete && this.crossBoundary(line)) return;
    this.keep(line);
    this.insideContentLine = !complete;
  }

  private keep(content: Buffer): void {
    // Cópia de propósito: guardar a fatia prenderia na memória o pedaço inteiro lido do disco, com as imagens.
    this.current?.chunks.push(Buffer.from(content));
  }

  private crossBoundary(line: Buffer): boolean {
    if (line.length > MAX_BOUNDARY_LINE) return false;
    const text = line.toString('latin1').trimEnd();
    const boundary = this.boundaries.find((b) => text === `--${b}` || text === `--${b}--`);
    if (boundary === undefined) return false;
    this.current = null;
    const isEnd = text.length === boundary.length + 4;
    if (!isEnd) this.state = 'header';
    else if (boundary === this.boundaries[0]) {
      this.contents.closed = true;
      this.state = 'stop';
    }
    return true;
  }

  private addHeaderLine(line: string): void {
    const atTop = this.boundaries.length === 0;
    // O TestComplete pode gravar um comentário "<!-- saved from ... -->" antes do cabeçalho.
    if (atTop && this.headerLines.length === 0 && (line === '' || line.startsWith('<!--'))) return;
    if (/^[ \t]/.test(line) && this.headerLines.length > 0) this.headerLines[this.headerLines.length - 1] += ` ${line.trim()}`;
    else if (line !== '') this.headerLines.push(line);
    if (line === '') this.endHeader(atTop);
  }

  private endHeader(atTop: boolean): void {
    const header = (name: string) => {
      const found = this.headerLines.find((l) => l.toLowerCase().startsWith(`${name}:`));
      return found ? found.slice(name.length + 1).trim() : '';
    };
    const type = header('content-type');
    const boundary = /^multipart\//i.test(type) ? /boundary\s*=\s*(?:"([^"]+)"|([^\s;]+))/i.exec(type) : null;
    const location = header('content-location');
    const encoding = header('content-transfer-encoding').toLowerCase();
    this.headerLines = [];
    this.state = 'body';
    if (boundary) {
      this.boundaries.push(boundary[1] ?? boundary[2]);
      this.contents.isMultipart = true;
    } else if (atTop) {
      this.state = 'stop';
    } else {
      const name = location ? this.wanted(location) : null;
      if (name === null) return;
      this.current = { encoding, chunks: [] };
      this.contents.parts.set(name, this.current);
    }
  }
}

function decodeQuotedPrintable(content: Buffer): Buffer {
  const text = content.toString('latin1').replace(/=[ \t]*\r?\n/g, '');
  return Buffer.from(
    text.replace(/=([0-9a-f]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16))),
    'latin1'
  );
}

export function decodeMhtPart(part: MhtPart): string {
  const content = Buffer.concat(part.chunks);
  if (part.encoding === 'base64') return Buffer.from(content.toString('latin1'), 'base64').toString('utf-8');
  if (part.encoding === 'quoted-printable') return decodeQuotedPrintable(content).toString('utf-8');
  return content.toString('utf-8');
}
