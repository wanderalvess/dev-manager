import { useCallback, useState } from 'react';
import type { KbChatResponse, KbSearchResponse, KbSource } from '../../../../shared/knowledgeBaseTypes';
import { friendlyKbError } from '../../utils/knowledgeBaseView';

export interface KbChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  /** Só nas respostas do assistente. */
  reply?: Pick<KbChatResponse, 'answerable' | 'mixedSources' | 'citations' | 'mode' | 'model' | 'usageWarning'>;
  isError?: boolean;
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

/** Conversa com a Base de Conhecimento: guarda o histórico e manda as últimas mensagens a cada pergunta. */
export function useKbChat() {
  const [messages, setMessages] = useState<KbChatMessage[]>([]);
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const [source, setSource] = useState<KbSource | ''>('');

  const send = useCallback(
    async (question: string) => {
      const text = question.trim();
      if (!text || isAsking) return;
      const history = messages
        .filter((m) => !m.isError && !m.search && (m.role === 'user' || m.reply?.answerable))
        .map((m) => ({ role: m.role, content: m.content }));
      const nextId = messages.length + 1;
      setMessages((prev) => [...prev, { id: nextId, role: 'user', content: text }]);
      setIsAsking(true);
      try {
        const res = await window.electronAPI.kbChat({ question: text, history, source: source || undefined });
        const reply = {
          answerable: res.answerable,
          mixedSources: res.mixedSources,
          citations: res.citations,
          mode: res.mode,
          model: res.model,
          usageWarning: res.usageWarning
        };
        setMessages((prev) => [...prev, { id: nextId + 1, role: 'assistant', content: res.answer, reply }]);
      } catch (err) {
        const message = friendlyKbError(err instanceof Error ? err.message : String(err));
        if (isNoLlmError(message)) {
          // A base respondeu, só falta o motor de IA: mostra os trechos encontrados e como ligar a resposta escrita.
          try {
            const res = await window.electronAPI.kbSearch({ query: text, k: 6, source: source || undefined });
            const notice = '> Sem motor de IA ativo: mostrei só os trechos da base. Para respostas escritas, configure um provedor em Configurações → IA & LLM.';
            setMessages((prev) => [...prev, searchMessage(nextId + 1, text, res.hits, notice)]);
            return;
          } catch {
            /* a busca também falhou: cai no erro original */
          }
        }
        setMessages((prev) => [...prev, { id: nextId + 1, role: 'assistant', content: message, isError: true }]);
      } finally {
        setIsAsking(false);
      }
    },
    [messages, isAsking, source]
  );

  /** Só busca: mostra os trechos e as fontes, sem chamar o motor de IA. */
  const search = useCallback(
    async (query: string) => {
      const text = query.trim();
      if (!text || isAsking) return;
      const nextId = messages.length + 1;
      setMessages((prev) => [...prev, { id: nextId, role: 'user', content: text }]);
      setIsAsking(true);
      try {
        const res = await window.electronAPI.kbSearch({ query: text, k: 6, source: source || undefined });
        setMessages((prev) => [...prev, searchMessage(nextId + 1, text, res.hits)]);
      } catch (err) {
        const message = friendlyKbError(err instanceof Error ? err.message : String(err));
        setMessages((prev) => [...prev, { id: nextId + 1, role: 'assistant', content: message, isError: true }]);
      } finally {
        setIsAsking(false);
      }
    },
    [messages, isAsking, source]
  );

  const clear = useCallback(() => setMessages([]), []);

  return { messages, isAsking, source, setSource, send, search, clear };
}
