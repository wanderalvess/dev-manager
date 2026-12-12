import { useCallback, useState } from 'react';
import type { KbChatResponse, KbSearchResponse, KbSource } from '../../../../shared/knowledgeBaseTypes';
import type { DocSearchResult } from '../../../../shared/types';
import { friendlyKbError } from '../../utils/knowledgeBaseView';
import { recordUnanswered } from '../../utils/unansweredQuestions';

export interface KbChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  /** Só nas respostas do assistente. */
  reply?: Pick<KbChatResponse, 'answerable' | 'mixedSources' | 'citations' | 'mode' | 'model' | 'usageWarning'>;
  isError?: boolean;
  /** Fontes de uma resposta sobre os documentos locais (sem trechos [n] da base compartilhada). */
  localSources?: Array<{ title: string; path: string }>;
  /** Resultado de "Só busca": trechos da base sem LLM; não entra no histórico enviado ao motor de IA. */
  search?: boolean;
}

/** Monta a resposta da busca sem LLM: cada trecho vira uma fonte [n] com o texto recuperado. */
function searchMessage(id: number, query: string, hits: KbSearchResponse['hits'], notice?: string): KbChatMessage {
  const message = buildSearchMessage(id, query, hits);
  return notice ? { ...message, content: `${notice}\n\n---\n\n${message.content}` } : message;
}

/** Erro de "sem motor de IA" (nenhum LLM ativo, Copilot ausente): dá para mostrar só os trechos da base. */
function isNoLlmError(message: string): boolean {
  return /provedor de LLM|motor de IA|copilot/i.test(message);
}

/** Onde o chat procura: nos documentos locais ou na Base de Conhecimento compartilhada (toda ela, só código ou só TDN). */
export type ChatScope = 'mine' | 'shared' | 'code' | 'tdn';

export const SCOPE_LABEL: Record<ChatScope, string> = {
  mine: 'Meus docs',
  shared: 'Base compartilhada',
  code: 'Só código',
  tdn: 'Só TDN'
};

/** Origem a mandar para a base compartilhada (undefined = código e TDN). */
export function scopeSource(scope: ChatScope): KbSource | undefined {
  return scope === 'code' || scope === 'tdn' ? scope : undefined;
}

const SNIPPET_LIMIT = 600;

/** Mantém as quebras de linha (tabelas e listas em Markdown dependem delas) e corta só no fim de uma linha. */
export function trimSnippet(text: string, limit = SNIPPET_LIMIT): { snippet: string; truncated: boolean } {
  const clean = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (clean.length <= limit) return { snippet: clean, truncated: false };
  const cut = clean.lastIndexOf('\n', limit);
  return { snippet: clean.slice(0, cut > limit / 2 ? cut : limit).trimEnd(), truncated: true };
}

function buildSearchMessage(id: number, query: string, hits: KbSearchResponse['hits']): KbChatMessage {
  if (hits.length === 0) {
    return { id, role: 'assistant', content: `Não encontrei "${query}" na base. Tente outras palavras ou o nome da rota.`, search: true };
  }
  const citations = hits.map((h, i) => ({
    n: i + 1,
    chunkId: h.chunkId,
    documentId: h.documentId,
    docType: h.docType,
    externalId: h.externalId,
    title: h.title,
    headingPath: h.headingPath,
    sourceUrl: h.sourceUrl,
    source: h.source,
    module: h.module,
    version: h.version
  }));
  const content = hits
    .map((h, i) => {
      const { snippet, truncated } = trimSnippet(h.text);
      return `**[${i + 1}] ${h.title}**\n\n${snippet}${truncated ? '\n\n…' : ''}`;
    })
    .join('\n\n---\n\n');
  const sources = new Set(hits.map((h) => h.source));
  return {
    id,
    role: 'assistant',
    content,
    search: true,
    reply: {
      answerable: true,
      mixedSources: sources.size > 1,
      citations,
      mode: 'busca sem IA'
    }
  };
}

/** Resultado de "só buscar" nos documentos locais: um trecho por arquivo, com a lista de arquivos como fontes. */
export function buildLocalSearchMessage(id: number, query: string, results: DocSearchResult[], notice?: string): KbChatMessage {
  if (results.length === 0) {
    return { id, role: 'assistant', content: `Não encontrei "${query}" nos seus documentos. Tente outras palavras.`, search: true };
  }
  const top = results.slice(0, 6);
  const body = top
    .map((r) => {
      const { snippet, truncated } = trimSnippet(r.chunk.text);
      return `**${r.chunk.entryTitle}**\n\n${snippet}${truncated ? '\n\n…' : ''}`;
    })
    .join('\n\n---\n\n');
  const seen = new Set<string>();
  const localSources = top
    .filter((r) => !seen.has(r.chunk.entryId) && seen.add(r.chunk.entryId))
    .map((r) => ({ title: r.chunk.entryTitle, path: r.chunk.entryId }));
  return { id, role: 'assistant', content: notice ? `${notice}\n\n---\n\n${body}` : body, search: true, localSources };
}

const NO_LLM_NOTICE =
  '> Sem motor de IA ativo: mostrei só os trechos encontrados. Para respostas escritas, configure um provedor em Configurações → IA & LLM.';

/** Conversa com a documentação (locais ou Base de Conhecimento): guarda o histórico e escolhe a origem a cada pergunta. */
export function useKbChat(initialScope: ChatScope = 'shared') {
  const [messages, setMessages] = useState<KbChatMessage[]>([]);
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const [scope, setScope] = useState<ChatScope>(initialScope);
  const source = scopeSource(scope);

  const run = useCallback(
    async (question: string, withAi: boolean) => {
      const text = question.trim();
      if (!text || isAsking) return;
      const history = messages
        .filter((m) => !m.isError && !m.search && (m.role === 'user' || m.reply?.answerable))
        .map((m) => ({ role: m.role, content: m.content }));
      const nextId = messages.length + 1;
      const push = (m: KbChatMessage) => setMessages((prev) => [...prev, m]);
      push({ id: nextId, role: 'user', content: text });
      setIsAsking(true);

      const fallbackSearch = async (): Promise<KbChatMessage> => {
        if (scope === 'mine') {
          const results = await window.electronAPI.searchDocs(text);
          if (results.length === 0) recordUnanswered(text, scope);
          return buildLocalSearchMessage(nextId + 1, text, results, withAi ? NO_LLM_NOTICE : undefined);
        }
        const res = await window.electronAPI.kbSearch({ query: text, k: 6, source });
        if (res.hits.length === 0) recordUnanswered(text, scope);
        return searchMessage(nextId + 1, text, res.hits, withAi ? NO_LLM_NOTICE : undefined);
      };

      try {
        if (!withAi) {
          push(await fallbackSearch());
          return;
        }
        if (scope === 'mine') {
          const res = await window.electronAPI.askDocsWithAi({ query: text, topK: 5 });
          push({
            id: nextId + 1,
            role: 'assistant',
            content: res.answer,
            reply: { answerable: true, mixedSources: false, citations: [], mode: 'meus docs', usageWarning: res.usageWarning },
            localSources: (res.sources || []).map((src) => ({ title: src.title, path: src.path }))
          });
          return;
        }
        const res = await window.electronAPI.kbChat({ question: text, history, source });
        if (!res.answerable) recordUnanswered(text, scope);
        push({
          id: nextId + 1,
          role: 'assistant',
          content: res.answer,
          reply: {
            answerable: res.answerable,
            mixedSources: res.mixedSources,
            citations: res.citations,
            mode: res.mode,
            model: res.model,
            usageWarning: res.usageWarning
          }
        });
      } catch (err) {
        const message = friendlyKbError(err instanceof Error ? err.message : String(err));
        if (withAi && isNoLlmError(message)) {
          // A busca funciona, só falta o motor de IA: mostra os trechos encontrados e como ligar a resposta escrita.
          try {
            push(await fallbackSearch());
            return;
          } catch {
            /* a busca também falhou: cai no erro original */
          }
        }
        push({ id: nextId + 1, role: 'assistant', content: message, isError: true });
      } finally {
        setIsAsking(false);
      }
    },
    [messages, isAsking, scope, source]
  );

  const send = useCallback((question: string) => run(question, true), [run]);
  /** Só busca: mostra os trechos e as fontes, sem chamar o motor de IA. */
  const search = useCallback((query: string) => run(query, false), [run]);
  const clear = useCallback(() => setMessages([]), []);

  return { messages, isAsking, scope, setScope, send, search, clear };
}
