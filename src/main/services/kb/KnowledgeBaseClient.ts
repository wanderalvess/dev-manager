import { isSafeUrl } from '../../utils/security';
import type {
  KbAskResponse,
  KbDivergenceReport,
  KbDocType,
  KbEmbeddingFill,
  KbFillResponse,
  KbIngestItem,
  KbIngestResponse,
  KbPendingChunk,
  KbSearchRequest,
  KbSearchResponse,
  KbSource
} from '../../../shared/knowledgeBaseTypes';
import { KB_MAX_BATCH } from '../../../shared/knowledgeBaseTypes';

export interface KnowledgeBaseClientConfig {
  baseUrl: string;
  apiKey: string;
  timeoutMs?: number;
  /** Substitui o `fetch` global (no Electron, `net.fetch` confia na CA da empresa; o do Node não). */
  fetchImpl?: typeof fetch;
}

export interface KbAskParams {
  question: string;
  k?: number;
  docType?: KbDocType;
  source?: KbSource;
  module?: string;
  embedding?: number[];
}

/** Cliente HTTP da API de conhecimento do Agile Space (header X-Api-Key). Sem estado além da configuração. */
export class KnowledgeBaseClient {
  private readonly base: string;

  constructor(private readonly config: KnowledgeBaseClientConfig) {
    const url = (config.baseUrl || '').trim().replace(/\/+$/, '');
    if (!isSafeUrl(url)) throw new Error('URL da Base de Conhecimento inválida.');
    if (!config.apiKey) throw new Error('Chave de API da Base de Conhecimento não configurada.');
    this.base = `${url}/api/v1/knowledge`;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await (this.config.fetchImpl ?? fetch)(`${this.base}${path}`, {
        method,
        headers: {
          'X-Api-Key': this.config.apiKey,
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs ?? 60_000)
      });
    } catch (err) {
      // O erro cru do fetch é só "fetch failed"; a causa (ECONNREFUSED, ENOTFOUND, timeout) diz o que fazer.
      const cause = (err as { cause?: { code?: string } }).cause?.code ?? (err as Error).name;
      const certHint = /CERT|SELF_SIGNED|ERR_SSL/i.test(String(cause))
        ? ' O certificado do servidor não é confiável nesta máquina (proxy corporativo?): instale a CA da empresa no Windows.'
        : '';
      throw new Error(`Não consegui falar com a Base de Conhecimento em ${new URL(this.base).host} (${cause}). Confira a URL e se o servidor está no ar.${certHint}`);
    }
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 300);
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          `Chave de API recusada (HTTP ${res.status}). Ela precisa dos escopos KNOWLEDGE_READ e KNOWLEDGE_WRITE.`
        );
      }
      throw new Error(`Base de Conhecimento respondeu HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
    }
    return (await res.json()) as T;
  }

  ingest(items: KbIngestItem[]): Promise<KbIngestResponse> {
    if (items.length === 0 || items.length > KB_MAX_BATCH) {
      throw new Error(`Envie de 1 a ${KB_MAX_BATCH} documentos por requisição.`);
    }
    return this.request('POST', '/ingest', { items });
  }

  search(req: KbSearchRequest): Promise<KbSearchResponse> {
    return this.request('POST', '/search', { k: 8, ...req });
  }

  ask(params: KbAskParams): Promise<KbAskResponse> {
    return this.request('POST', '/ask', { k: 8, provider: 'none', ...params });
  }

  pendingChunks(limit = 100): Promise<KbPendingChunk[]> {
    return this.request('GET', `/chunks/pending?limit=${limit}`);
  }

  fillEmbeddings(items: KbEmbeddingFill[]): Promise<KbFillResponse> {
    return this.request('PUT', '/chunks/embeddings', { items });
  }

  divergences(module?: string, limit?: number): Promise<KbDivergenceReport> {
    const q = new URLSearchParams();
    if (module) q.set('module', module);
    if (limit) q.set('limit', String(limit));
    const qs = q.toString();
    return this.request('GET', `/divergences${qs ? `?${qs}` : ''}`);
  }
}
