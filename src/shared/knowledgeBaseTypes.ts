/**
 * Contrato do cliente da Base de Conhecimento do Agile Space (/api/v1/knowledge).
 * Espelha os DTOs do backend (KnowledgeIngestDtos, KnowledgeSearchDtos, KnowledgeAskDtos, KnowledgeDivergenceDtos).
 */

export type KbDocType = 'api_doc' | 'tdn_page' | 'prompt' | 'skill' | 'instruction';
export type KbSource = 'code' | 'tdn';

export const KB_MAX_BATCH = 50;

export interface KbIngestItem {
  docType: KbDocType;
  externalId: string;
  title: string;
  content: string;
  source?: KbSource;
  sourceUrl?: string;
  module?: string;
  version?: string;
  category?: string;
  tags?: string[];
  /** Referências "docType:externalId" de outros documentos (liga código a TDN). */
  related?: string[];
  visibility?: 'shared';
  embedding?: number[];
}

export type KbIngestStatus = 'created' | 'updated' | 'unchanged' | 'error';

export interface KbIngestItemResult {
  docType: string;
  externalId: string;
  status: KbIngestStatus;
  id?: string;
  message?: string;
  warnings?: string[];
}

export interface KbIngestResponse {
  created: number;
  updated: number;
  unchanged: number;
  errors: number;
  results: KbIngestItemResult[];
}

export interface KbSearchRequest {
  query?: string;
  embedding?: number[];
  k?: number;
  docType?: KbDocType;
  source?: KbSource;
  module?: string;
}

export interface KbHit {
  chunkId: string;
  documentId: string;
  docType: string;
  externalId: string;
  title: string;
  headingPath?: string;
  text: string;
  sourceUrl?: string;
  source?: string;
  module?: string;
  version?: string;
  score: number;
  textRank?: number | null;
  vectorRank?: number | null;
}

export interface KbSearchResponse {
  mode: 'hybrid' | 'text' | 'vector';
  hits: KbHit[];
}

export interface KbCitation {
  n: number;
  chunkId: string;
  documentId: string;
  docType: string;
  externalId: string;
  title: string;
  headingPath?: string;
  sourceUrl?: string;
  source?: string;
  module?: string;
  version?: string;
}

export interface KbAskResponse {
  provider: string;
  mode: string;
  answerable: boolean;
  /** Há trechos de código e de TDN juntos: vale comparar (ver divergências). */
  mixedSources: boolean;
  systemPrompt: string;
  userPrompt: string;
  citations: KbCitation[];
}

export interface KbPendingChunk {
  chunkId: string;
  documentId: string;
  /** Texto exato que deve virar embedding (título + caminho + trecho). */
  input: string;
}

export interface KbEmbeddingFill {
  chunkId: string;
  embedding: number[];
}

export interface KbFillResponse {
  updated: number;
  rejected: string[];
}

export interface KbDocRef {
  id: string;
  externalId: string;
  title: string;
  sourceUrl?: string;
  version?: string;
  module?: string;
}

export interface KbDivergencePair {
  code: KbDocRef;
  tdn: KbDocRef;
  shared: number;
  similarity: number;
  status: 'aligned' | 'review' | 'diverges';
  onlyInCode: string[];
  onlyInTdn: string[];
  /** O que foi contado como compartilhado (até 30). Servidores mais antigos não enviam. */
  sharedItems?: string[];
  /** Campos de envelope/paginação/erro padrão só de um lado: não entram na nota, mas nunca somem. */
  informativeOnlyInCode?: string[];
  informativeOnlyInTdn?: string[];
}

/** Vínculos código → TDN do mapa revisado (`docs/related-map.yml` do prompt-hub), lidos do disco. */
export interface KbRelatedLinks {
  /** Caminho do arquivo do mapa (pode ainda não existir). */
  path: string;
  exists: boolean;
  /** `externalId` do documento de código → `externalId` das páginas do TDN ligadas a ele. */
  links: Record<string, string[]>;
}

export interface KbDivergenceReport {
  pairCount: number;
  diverging: number;
  review: number;
  aligned: number;
  pairs: KbDivergencePair[];
  unlinkedCodeCount: number;
  unlinkedCode: string[];
}

/** Configuração do destino (URL do backend + chave de API com KNOWLEDGE_READ/KNOWLEDGE_WRITE). */
export interface KnowledgeBaseSettings {
  enabled: boolean;
  baseUrl: string;
  /** Criptografado em repouso (ver ConfigService.encryptSecretsForDisk). */
  apiKey?: string;
  /** Pasta local do prompt-hub (clone) usada pelo importador. */
  sourcePath?: string;
  /** Quem escreve a resposta do chat: o motor de IA configurado no Hub (padrão) ou o GitHub Copilot CLI. */
  chatEngine?: 'llm' | 'copilot-cli';
  /** Caminho do executável do Copilot CLI; vazio usa `copilot` do PATH. */
  copilotCommand?: string;
  /** Modelo do Copilot (ex.: claude-sonnet-5.5); vazio usa o padrão dele. */
  copilotModel?: string;
}

/** Uma mensagem anterior da conversa, enviada ao chat para manter o contexto. */
export interface KbChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface KbChatRequest {
  question: string;
  history?: KbChatTurn[];
  k?: number;
  docType?: KbDocType;
  source?: KbSource;
  module?: string;
}

export interface KbChatResponse {
  answer: string;
  /** false quando a base não trouxe nada: a resposta diz isso em vez de inventar. */
  answerable: boolean;
  mixedSources: boolean;
  citations: KbCitation[];
  /** hybrid (texto + significado), text ou vector, conforme o que foi possível usar. */
  mode: string;
  provider?: string;
  model?: string;
  usageWarning?: string;
}

/** Um documento de endpoint gerado a partir do código (rascunho até ser publicado na pasta do prompt-hub). */
export interface KbGeneratedDoc {
  id: string;
  /** Caminho dentro do prompt-hub (`docs/Documentação do Código/<módulo>/mapeamento-api-*.md`). */
  relPath: string;
  title: string;
  method: string;
  /** Vazios nos documentos importados de uma pasta (o título já diz o que é). */
  url: string;
  controller: string;
  /** Arquivo do controller, relativo ao projeto. */
  sourceFile: string;
  content: string;
  /** Em relação ao arquivo que já está na pasta do prompt-hub (`unknown` se a pasta não está configurada). */
  status: 'new' | 'changed' | 'same' | 'unknown';
}

export interface KbCodeScan {
  scanId: string;
  /** `project`: endpoints mapeados do código; `folder`: documentos Markdown já prontos (ex.: gerados por skills). */
  kind: 'project' | 'folder';
  projectPath: string;
  module: string;
  controllers: number;
  javaFiles: number;
  /** A varredura parou no limite de arquivos. */
  truncated: boolean;
  docs: KbGeneratedDoc[];
  /** `openwiki`: a pasta lida é a `openwiki/` que a esteira de CI gera na raiz do repositório. */
  source?: 'openwiki';
}

/** Pasta `openwiki/` achada num projeto (documentação gerada pela esteira de CI da Engenharia). */
export interface KbOpenWikiInfo {
  /** Caminho absoluto da pasta `openwiki/`. */
  path: string;
  /** Páginas de documentação (`.md`), sem contar `log.md` e `INSTRUCTIONS.md`. */
  pages: number;
  /** Data (ISO) dos arquivos da pasta: a do `.last-update.json` ou, sem ele, a do `index.md`. */
  updatedAt: string | null;
}

export interface KbPublishCodeResult {
  written: number;
  root: string;
  files: string[];
}
