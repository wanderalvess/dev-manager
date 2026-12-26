import http from 'http';
import https from 'https';

export interface SimpleHttpResponse {
  ok: boolean;
  status: number;
  statusText: string;
  text: () => Promise<string>;
  /** Corpo bruto, sem decodificar como texto — necessário pra baixar binários (PDF, DOCX, imagens). */
  buffer: () => Promise<Buffer>;
  /** Cabeçalhos da resposta (ex.: `location` de um redirect, que esta função não segue sozinha). */
  headers?: http.IncomingHttpHeaders;
}

/** Sem `timeout` explícito, uma conexão que para de responder travaria a chamada para sempre. */
const DEFAULT_IDLE_TIMEOUT_MS = 60_000;
/** Teto do corpo da resposta: um servidor com defeito (ou hostil) não pode estourar a memória do app. */
const MAX_RESPONSE_BYTES = 512 * 1024 * 1024;

export interface HttpRequestOptions {
  method: string;
  headers: Record<string, string>;
  body?: string;
  timeout?: number;
  /** Exige certificado válido (públicas e as do Windows, ver systemCa). Use quando a URL ou o corpo levam segredo. */
  verifyTls?: boolean;
  /** Chamado a cada pedaço recebido de uma resposta 2xx; `total` vem do content-length, se informado. Falha aqui não afeta o download. */
  onProgress?: (received: number, total?: number) => void;
}

function executeRequest(urlStr: string, options: HttpRequestOptions): Promise<SimpleHttpResponse> {
  return new Promise((resolve, reject) => {
    try {
      const urlObj = new URL(urlStr);
      const isHttps = urlObj.protocol === 'https:';
      const client = isHttps ? https : http;

      const req = client.request(
        urlStr,
        {
          method: options.method,
          headers: options.headers,
          // Em redes corporativas com proxy SSL inspect, evita erro "self signed certificate in certificate chain"
          rejectUnauthorized: options.verifyTls === true,
          // Suporte a Happy Eyeballs (IPv6/IPv4) no Node.js 18+ para evitar falha quando localhost resolve pra ::1
          autoSelectFamily: true,
          autoSelectFamilyAttemptTimeout: 250
        } as any,
        (res) => {
          const chunks: Buffer[] = [];
          let received = 0;
          const statusOk = (res.statusCode || 200) >= 200 && (res.statusCode || 200) < 300;
          const declared = Number(res.headers?.['content-length']);
          const total = Number.isFinite(declared) && declared > 0 ? declared : undefined;
          res.on('data', (chunk) => {
            const piece = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            received += piece.length;
            if (received > MAX_RESPONSE_BYTES) {
              req.destroy(new Error(`Resposta HTTP maior que o limite de ${MAX_RESPONSE_BYTES / (1024 * 1024)} MB`));
              return;
            }
            chunks.push(piece);
            if (statusOk && options.onProgress) {
              try {
                options.onProgress(received, total);
              } catch {
                // Observador do progresso nunca derruba o download
              }
            }
          });
          // Conexão que cai no meio não emite `end`, e o timeout não dispara num socket já fechado: sem isto a promessa nunca terminaria
          const dropped = () => reject(new Error(`A conexão caiu no meio da resposta (${received} de ${total ?? '?'} bytes recebidos). Tente de novo.`));
          res.on('error', dropped);
          res.on('close', () => {
            if (res.complete === false) dropped();
          });
          res.on('end', () => {
            const bodyBuffer = Buffer.concat(chunks);
            const statusCode = res.statusCode || 200;
            resolve({
              ok: statusCode >= 200 && statusCode < 300,
              status: statusCode,
              statusText: res.statusMessage || `${statusCode}`,
              text: async () => bodyBuffer.toString('utf-8'),
              buffer: async () => bodyBuffer,
              headers: res.headers
            });
          });
        }
      );

      req.on('error', (err) => {
        reject(err);
      });

      const timeoutMs = options.timeout && options.timeout > 0 ? options.timeout : DEFAULT_IDLE_TIMEOUT_MS;
      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error(`Timeout de requisição HTTP excedido (${timeoutMs}ms)`));
      });

      if (options.body) {
        req.write(options.body);
      }
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Executa requisição HTTP/HTTPS com suporte a certificados corporativos autoassinados
 * (Zscaler, proxy TOTVS, etc). Se a conexão com localhost falhar por restrição IPv6 (comum no Windows),
 * realiza fallback transparente para 127.0.0.1.
 */
export async function httpRequest(urlStr: string, options: HttpRequestOptions): Promise<SimpleHttpResponse> {
  try {
    return await executeRequest(urlStr, options);
  } catch (err: any) {
    try {
      const urlObj = new URL(urlStr);
      if (urlObj.hostname.toLowerCase() === 'localhost') {
        const ipv4Url = urlStr.replace('://localhost', '://127.0.0.1');
        return await executeRequest(ipv4Url, options);
      }
    } catch {
      // Ignora erro de parsing no fallback
    }
    throw err;
  }
}
