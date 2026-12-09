import React, { useEffect, useRef, useState } from "react";
import { BookOpen, Loader2, Search, Send, Trash2 } from "lucide-react";
import type { KbStatus } from "../../../../main/services/kb/KnowledgeBaseService";
import type { KbSource } from "../../../../shared/knowledgeBaseTypes";
import { useKbChat } from "../../hooks/docs/useKbChat";
import { KbChatMessageView } from "./KbChatMessageView";

interface KbChatPanelProps {
  onNavigateToSettings?: () => void;
}

const EXAMPLES = [
  "Que validações o endpoint PUT /embalagem/salvar faz?",
  "Qual página do TDN descreve a rota de preço fixo?",
  "O que o código faz e o TDN não diz sobre limite de crédito?",
];

/** Chat com a Base de Conhecimento compartilhada (código das APIs Java + TDN), respondendo com o LLM ativo do Hub. */
export const KbChatPanel: React.FC<KbChatPanelProps> = ({
  onNavigateToSettings,
}) => {
  const chat = useKbChat();
  const [status, setStatus] = useState<KbStatus | null>(null);
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!chat.isAsking) {
      setElapsed(0);
      return undefined;
    }
    const startedAt = Date.now();
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - startedAt) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [chat.isAsking]);

  useEffect(() => {
    window.electronAPI
      .kbStatus()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [chat.messages.length, chat.isAsking]);

  const submit = () => {
    const question = text;
    setText("");
    void chat.send(question);
  };

  const searchOnly = () => {
    const query = text;
    setText("");
    void chat.search(query);
  };

  if (status && !(status.enabled && status.configured)) {
    return (
      <div className="cockpit-panel rounded-xl p-6 border border-border bg-card text-center space-y-3">
        <BookOpen className="w-6 h-6 text-primary mx-auto" />
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          A Base de Conhecimento compartilhada ainda não está conectada. Informe
          a URL do servidor e a chave de API, marque &quot;Usar a Base de
          Conhecimento&quot; e salve.
        </p>
        {onNavigateToSettings && (
          <button
            type="button"
            onClick={onNavigateToSettings}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            Abrir Configurações → IA &amp; LLM
          </button>
        )}
      </div>
    );
  }

  const canSend = !chat.isAsking && !!text.trim();

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <div className="flex-1 min-h-0 overflow-y-auto" aria-live="polite">
        <div
          className={`mx-auto w-full max-w-3xl space-y-4 px-1 py-2 ${chat.messages.length === 0 ? "h-full flex flex-col justify-center" : ""}`}
        >
          {chat.messages.length === 0 && (
            <div className="text-center space-y-4">
              <div className="mx-auto w-11 h-11 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-primary" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-foreground">
                  Converse com a Base de Conhecimento
                </h2>
                <p className="text-xs text-muted-foreground max-w-xl mx-auto">
                  Pergunte sobre as APIs Java e o TDN. A resposta cita as fontes{" "}
                  <span className="font-mono text-primary">[n]</span> e avisa
                  quando código e TDN dizem coisas diferentes. Dica: com o nome
                  da rota na pergunta a busca acerta mais.
                </p>
              </div>
              <div className="flex flex-col items-stretch gap-2 max-w-xl mx-auto">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => void chat.send(example)}
                    className="text-xs text-left px-3.5 py-2.5 rounded-xl border border-border bg-card text-foreground hover:border-primary/50 hover:bg-muted/40 cursor-pointer"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}
          {chat.messages.map((m) => (
            <KbChatMessageView key={m.id} message={m} />
          ))}
          {chat.isAsking && (
            <div className="flex items-start gap-2.5" role="status">
              <div className="w-7 h-7 shrink-0 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
                <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-border bg-card px-3.5 py-2 text-xs text-muted-foreground">
                Consultando a base e escrevendo a resposta... {elapsed}s
                {elapsed >= 20 && (
                  <span>
                    {" "}
                    · modelos locais podem levar alguns minutos; a lupa mostra
                    os trechos na hora.
                  </span>
                )}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl rounded-2xl border border-border bg-card focus-within:border-primary/50 transition-colors">
        <textarea
          value={text}
          rows={2}
          placeholder="Pergunte sobre uma API, uma rota ou uma divergência..."
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (canSend) submit();
            }
          }}
          className="w-full resize-none bg-transparent px-4 pt-3 pb-1 text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
        <div className="flex items-center gap-2 px-2.5 pb-2.5">
          <select
            aria-label="Filtrar por origem"
            value={chat.source}
            onChange={(e) => chat.setSource(e.target.value as KbSource | "")}
            className="rounded-lg border border-border bg-muted/40 px-2 py-1.5 text-2xs text-foreground"
          >
            <option value="">Código e TDN</option>
            <option value="code">Só código</option>
            <option value="tdn">Só TDN</option>
          </select>
          <span className="hidden sm:inline text-2xs text-muted-foreground">
            Enter envia · Shift+Enter quebra linha
          </span>
          <div className="ml-auto flex items-center gap-2">
            {chat.messages.length > 0 && (
              <button
                type="button"
                onClick={chat.clear}
                className="rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
                aria-label="Limpar a conversa"
                title="Limpar a conversa"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={searchOnly}
              disabled={!canSend}
              title="Buscar na base sem usar IA"
              className="rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-muted/60 disabled:opacity-50 cursor-pointer"
              aria-label="Só buscar na base"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!canSend}
              className="rounded-full bg-primary text-primary-foreground p-2 disabled:opacity-50 cursor-pointer"
              aria-label="Enviar pergunta"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
