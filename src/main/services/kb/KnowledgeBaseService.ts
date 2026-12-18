import fs from 'fs';
import path from 'path';
import type { ConfigService } from '../ConfigService';
import type { LlmService } from '../LlmService';
import { buildChatMessages, KB_NOT_FOUND_ANSWER, messagesToPrompt } from '../../../shared/knowledgeBaseChat';
import { isRelatedIdValid, parseRelatedMap, RELATED_MAP_FILE, setRelatedLinks } from '../../../shared/knowledgeBaseRelated';
import { isSafeLocalPath } from '../../utils/security';
import type {
  KbAskResponse,
  KbChatRequest,
  KbChatResponse,
  KbCodeScan,
  KbOpenWikiInfo,
  KbDivergenceReport,
  KbPublishCodeResult,
  KbRelatedLinks,
  KbSearchRequest,
  KbSearchResponse
} from '../../../shared/knowledgeBaseTypes';
import { CodeDocsGenerator } from './CodeDocsGenerator';
import { findOpenWiki } from './openWikiFolder';
import { runCopilot, type SpawnFn } from './copilotCli';
import { KnowledgeBaseClient, type KbAskParams } from './KnowledgeBaseClient';
import { KnowledgeBaseEmbedder, type EmbedderProgress } from './KnowledgeBaseEmbedder';
import {
  syncPendingEmbeddings,
  type EmbeddingSyncProgress,
  type EmbeddingSyncResult
} from './KnowledgeBaseEmbeddingSync';
import { KnowledgeBaseImportService, type KbImportProgress, type KbImportSummary } from './KnowledgeBaseImportService';

export interface KbStatus {
  enabled: boolean;
  configured: boolean;
  baseUrl: string;
  hasApiKey: boolean;
  sourcePath: string;
  /** O modelo de embeddings já está na máquina (busca híbrida e cálculo dos pendentes disponíveis). */
  embeddingModelReady: boolean;
}

export type KbEmbeddingsProgress =
  | { phase: 'download'; doneBytes: number; totalBytes: number }
  | { phase: 'embedding'; done: number; rejected: number };

/** Fachada da Base de Conhecimento: monta o cliente a partir das configurações salvas. */
export class KnowledgeBaseService {
  private embedder: KnowledgeBaseEmbedder | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly llmService?: Pick<LlmService, 'chat'>,
    private readonly spawnFn?: SpawnFn,
    private readonly fetchImpl?: typeof fetch
  ) {}

  private getEmbedder(): KnowledgeBaseEmbedder {
    this.embedder ??= new KnowledgeBaseEmbedder(
      path.join(path.dirname(this.configService.getConfigFilePath()), 'models', 'kb-multilingual-minilm')
    );
    return this.embedder;
  }

  getStatus(): KbStatus {
    const kb = this.configService.getSettings().knowledgeBase;
    return {
      enabled: Boolean(kb?.enabled),
      configured: Boolean(kb?.baseUrl && kb?.apiKey),
      baseUrl: kb?.baseUrl ?? '',
      hasApiKey: Boolean(kb?.apiKey),
      sourcePath: kb?.sourcePath ?? '',
      embeddingModelReady: this.getEmbedder().isDownloaded()
    };
  }

  private client(): KnowledgeBaseClient {
    const kb = this.configService.getSettings().knowledgeBase;
    if (!kb?.enabled) throw new Error('A Base de Conhecimento está desativada nas configurações.');
    return new KnowledgeBaseClient({ baseUrl: kb.baseUrl, apiKey: kb.apiKey ?? '', fetchImpl: this.fetchImpl });
  }

  /** Vetor da pergunta com o modelo local; sem o modelo (ou se falhar) a busca segue só por texto. */
  private async queryEmbedding(text: string | undefined, given?: number[]): Promise<number[] | undefined> {
    if (given || !text) return given;
    const embedder = this.getEmbedder();
    if (!embedder.isDownloaded()) return undefined;
    try {
      return (await embedder.embed([text]))[0];
    } catch {
      return undefined;
    }
  }

  async search(req: KbSearchRequest): Promise<KbSearchResponse> {
    const client = this.client();
    return client.search({ ...req, embedding: await this.queryEmbedding(req.query, req.embedding) });
  }

  async ask(params: KbAskParams): Promise<KbAskResponse> {
    const client = this.client();
    return client.ask({ ...params, embedding: await this.queryEmbedding(params.question, params.embedding) });
  }

  /**
   * Responde com o LLM ativo do Hub a partir dos trechos recuperados (o servidor da base não chama LLM). Sem trechos,
   * devolve o aviso de "não encontrei" sem gastar tokens.
   */
  async chat(req: KbChatRequest): Promise<KbChatResponse> {
    const question = req.question?.trim() ?? '';
    if (!question) throw new Error('A pergunta não pode estar vazia.');
    const kb = this.configService.getSettings().knowledgeBase;
    const useCopilot = kb?.chatEngine === 'copilot-cli';
    if (!useCopilot && !this.llmService) throw new Error('O motor de IA não está disponível neste modo.');

    const ask = await this.ask({
      question,
      k: req.k,
      docType: req.docType,
      source: req.source,
      module: req.module
    });
    const base = { mixedSources: ask.mixedSources, citations: ask.citations, mode: ask.mode };
    if (!ask.answerable) return { ...base, answer: KB_NOT_FOUND_ANSWER, answerable: false };

    const messages = buildChatMessages(ask, req.history);
    if (useCopilot) {
      const text = await runCopilot(
        messagesToPrompt(messages),
        { command: kb?.copilotCommand, model: kb?.copilotModel },
        this.spawnFn
      );
      return { ...base, answer: text, answerable: true, provider: 'GitHub Copilot CLI', model: kb?.copilotModel || undefined };
    }

    const reply = await this.llmService!.chat({ messages, temperature: 0.2, source: 'kb-chat', noThinking: true });
    return {
      ...base,
      answer: reply.text,
      answerable: true,
      provider: reply.provider,
      model: reply.model,
      usageWarning: reply.usageWarning
    };
  }

  /** Confere o Copilot CLI das configurações com uma pergunta curta; devolve a resposta ou lança o erro com o que fazer. */
  async testCopilot(): Promise<{ ok: true; reply: string }> {
    const kb = this.configService.getSettings().knowledgeBase;
    const reply = await runCopilot(
      'Responda apenas com a palavra OK.',
      { command: kb?.copilotCommand, model: kb?.copilotModel, timeoutMs: 60_000 },
      this.spawnFn
    );
    return { ok: true, reply: reply.slice(0, 200) };
  }

  divergences(module?: string, limit?: number): Promise<KbDivergenceReport> {
    return this.client().divergences(module, limit);
  }

  private readonly codeDocs = new CodeDocsGenerator();

  private promptHubRoot(required: boolean): string {
    const root = (this.configService.getSettings().knowledgeBase?.sourcePath ?? '').trim();
    if (!root && required) throw new Error('Informe a pasta do prompt-hub nas configurações da Base de Conhecimento.');
    if (root && !isSafeLocalPath(root)) throw new Error('Caminho da pasta do prompt-hub inválido ou remoto não permitido.');
    return root;
  }

  /** Mapeia os controllers Spring de um projeto e devolve um rascunho de documento por endpoint (nada é gravado). */
  scanCode(projectPath: string, module?: string): KbCodeScan {
    return this.codeDocs.scan(projectPath, module, this.promptHubRoot(false));
  }

  /** Lê uma pasta de documentos Markdown prontos (ex.: gerados pelas skills) para revisar e publicar como o mapeamento. */
  scanCodeFolder(folderPath: string, module?: string): KbCodeScan {
    return this.codeDocs.scanFolder(folderPath, module, this.promptHubRoot(false));
  }

  /** Pasta `openwiki/` do projeto (gerada pela esteira de CI), ou `null` se ele não tem. */
  detectOpenWiki(projectPath: string): KbOpenWikiInfo | null {
    if (typeof projectPath !== 'string' || !projectPath.trim()) return null;
    if (!isSafeLocalPath(projectPath)) throw new Error('Caminho do projeto inválido ou remoto não permitido.');
    return findOpenWiki(projectPath);
  }

  /** Grava na pasta do prompt-hub os documentos escolhidos de uma varredura; a importação é um passo à parte. */
  publishCode(scanId: string, ids: string[], overrides?: Record<string, string>): KbPublishCodeResult {
    if (typeof scanId !== 'string' || !Array.isArray(ids) || !ids.every((i) => typeof i === 'string')) throw new Error('Pedido inválido.');
    if (overrides !== undefined && (typeof overrides !== 'object' || overrides === null || Array.isArray(overrides))) throw new Error('Pedido inválido.');
    return this.codeDocs.publish(scanId, ids, this.promptHubRoot(true), overrides);
  }

  /** Pasta do prompt-hub configurada e válida; o mapa de vínculos fica dentro dela. */
  private relatedMapPath(): string {
    const root = (this.configService.getSettings().knowledgeBase?.sourcePath ?? '').trim();
    if (!root) throw new Error('Informe a pasta do prompt-hub nas configurações da Base de Conhecimento.');
    if (!isSafeLocalPath(root)) throw new Error('Caminho da pasta do prompt-hub inválido ou remoto não permitido.');
    return path.join(root, RELATED_MAP_FILE);
  }

  /** Lê os vínculos código → TDN do `related-map.yml` do prompt-hub. */
  getRelatedLinks(): KbRelatedLinks {
    const file = this.relatedMapPath();
    if (!fs.existsSync(file)) return { path: file, exists: false, links: {} };
    return { path: file, exists: true, links: Object.fromEntries(parseRelatedMap(fs.readFileSync(file, 'utf-8'))) };
  }

  /**
   * Grava as páginas do TDN de um documento de código no `related-map.yml` (lista vazia desfaz o vínculo). Só altera o
   * arquivo local: as divergências do servidor mudam depois de importar a pasta de novo.
   */
  setRelatedLinks(code: string, tdnIds: string[]): KbRelatedLinks {
    if (!isRelatedIdValid(code) || !Array.isArray(tdnIds) || !tdnIds.every(isRelatedIdValid)) {
      throw new Error('Documento de código ou página do TDN inválidos.');
    }
    const file = this.relatedMapPath();
    const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf-8') : '';
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, setRelatedLinks(current, code, tdnIds), 'utf-8');
    return this.getRelatedLinks();
  }

  importFolder(
    options: { path?: string; version?: string; onProgress?: (p: KbImportProgress) => void } = {}
  ): Promise<KbImportSummary> {
    const kb = this.configService.getSettings().knowledgeBase;
    const root = (options.path || kb?.sourcePath || '').trim();
    if (!root) throw new Error('Informe a pasta do prompt-hub nas configurações da Base de Conhecimento.');
    if (!isSafeLocalPath(root)) throw new Error('Caminho da pasta do prompt-hub inválido ou remoto não permitido.');
    return new KnowledgeBaseImportService(this.client()).importFolder(root, options);
  }

  /**
   * Calcula e envia os embeddings dos trechos pendentes. Com `downloadModel`, baixa o modelo antes se faltar
   * (cerca de 135 MB); sem ele, exige o modelo já presente (é o caso da tool MCP, que não baixa nada sozinha).
   */
  async syncEmbeddings(
    options: { downloadModel?: boolean; onProgress?: (p: KbEmbeddingsProgress) => void } = {}
  ): Promise<EmbeddingSyncResult> {
    const client = this.client();
    const embedder = this.getEmbedder();
    if (!embedder.isDownloaded()) {
      if (!options.downloadModel) {
        throw new Error('O modelo de embeddings ainda não foi baixado. Baixe pelo card da Base de Conhecimento no Hub.');
      }
      await embedder.download((p: EmbedderProgress) => {
        if (p.phase === 'download') {
          options.onProgress?.({ phase: 'download', doneBytes: p.doneBytes ?? 0, totalBytes: p.totalBytes ?? 0 });
        }
      });
    }
    return syncPendingEmbeddings(client, embedder, (p: EmbeddingSyncProgress) =>
      options.onProgress?.({ phase: 'embedding', ...p })
    );
  }
}
