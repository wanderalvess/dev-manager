import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  GitCompare,
} from "lucide-react";
import { isLocalDoc } from '../../utils/docsPageUtils';
import { MarkdownBlocks } from "../markdown/MarkdownBlocks";
import { parseMarkdownBlocks } from "../../utils/markdownReaderParser";
import type { KbChatMessage } from "../../hooks/docs/useKbChat";

const SOURCE_LABEL: Record<string, string> = { code: "código", tdn: "TDN" };

interface KbChatMessageViewProps {
  message: KbChatMessage;
  /** Abre o documento local no leitor do Hub. */
  onOpenLocal?: (filePath: string, title: string) => void;
  /** Refaz a última pergunta; só na última resposta. */
  onAskAgain?: () => void;
}

/** Uma mensagem do chat: balão do usuário, ou resposta com aviso de divergência e as fontes [n]. */
export const KbChatMessageView: React.FC<KbChatMessageViewProps> = ({
  message,
  onOpenLocal,
  onAskAgain,
}) => {
  // Mesmo leitor de Markdown do resto do Hub: renderiza tabelas (a base devolve campos de API em tabela) e blocos de código.
  const blocks = useMemo(
    () => parseMarkdownBlocks(message.content),
    [message.content],
  );
  const [copied, setCopied] = useState(false);
  const [copiedCodeIndex, setCopiedCodeIndex] = useState<number | null>(null);

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-primary/10 border border-primary/30 px-3.5 py-2 text-xs text-foreground whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    );
  }

  const { reply } = message;
  return (
    <div className="flex items-start gap-2.5">
      <div className="w-7 h-7 shrink-0 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
        <BookOpen className="w-3.5 h-3.5 text-primary" />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div
          className={`rounded-2xl rounded-tl-sm border px-4 py-3 ${
            message.isError
              ? "border-destructive/40 bg-destructive/5"
              : "border-border bg-card"
          }`}
        >
          {message.isError && (
            <div className="flex items-center gap-1.5 text-2xs font-bold text-destructive mb-1">
              <AlertTriangle className="w-3 h-3" /> Não foi possível responder
            </div>
          )}
          <MarkdownBlocks
            blocks={blocks}
            searchTerm=""
            copiedCodeIndex={copiedCodeIndex}
            onCopyCode={(code, index) => {
              void navigator.clipboard.writeText(code);
              setCopiedCodeIndex(index);
              setTimeout(() => setCopiedCodeIndex(null), 2000);
            }}
          />
          {reply?.mixedSources && reply.answerable && (
            <div className="mt-2 flex items-center gap-1.5 text-2xs text-warning">
              <GitCompare className="w-3 h-3" /> Esta resposta combina código e
              TDN: confira se eles dizem o mesmo.
            </div>
          )}
          {reply?.usageWarning && (
            <div className="mt-2 text-2xs text-warning">
              {reply.usageWarning}
            </div>
          )}
        </div>

        {reply && reply.citations.length > 0 && (
          <ul className="space-y-1 pl-1" aria-label="Fontes">
            {reply.citations.map((c) => (
              <li
                key={c.chunkId}
                className="flex items-start gap-2 text-2xs text-muted-foreground"
              >
                <span className="font-mono font-bold text-primary shrink-0">
                  [{c.n}]
                </span>
                <span className="min-w-0">
                  <span className="text-foreground font-semibold">
                    {c.title}
                  </span>
                  {c.headingPath && c.headingPath !== c.title && (
                    <span> › {c.headingPath}</span>
                  )}
                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-muted font-mono">
                    {[SOURCE_LABEL[c.source ?? ""] ?? c.docType, c.module]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {c.sourceUrl && /^https?:\/\//.test(c.sourceUrl) && (
                    <button
                      type="button"
                      onClick={() =>
                        window.electronAPI.openExternal(c.sourceUrl as string)
                      }
                      className="ml-1.5 inline-flex items-center gap-0.5 text-primary hover:underline cursor-pointer"
                    >
                      abrir <ExternalLink className="w-2.5 h-2.5" />
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}

        {message.localSources && message.localSources.length > 0 && (
          <ul className="space-y-1 pl-1" aria-label="Documentos consultados">
            {message.localSources.map((src) => (
              <li key={src.path} className="flex items-center gap-2 text-2xs text-muted-foreground">
                <span className="text-foreground font-semibold truncate" title={src.path}>
                  {src.title}
                </span>
                {onOpenLocal && (
                  <button
                    type="button"
                    onClick={() => onOpenLocal(src.path, src.title)}
                    className="text-primary hover:underline cursor-pointer shrink-0"
                  >
                    ler
                  </button>
                )}
                {isLocalDoc(src.path) && (
                  <button
                    type="button"
                    onClick={() => void window.electronAPI.openDocFile(src.path, "editor")}
                    className="inline-flex items-center gap-0.5 text-primary hover:underline cursor-pointer shrink-0"
                  >
                    abrir <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center gap-3 pl-1 text-2xs">
          {!message.isError && (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(message.content).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                });
              }}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <span aria-live="polite">{copied ? "Copiado" : "Copiar resposta"}</span>
            </button>
          )}
          {onAskAgain && (
            <button type="button" onClick={onAskAgain} className="text-muted-foreground hover:text-foreground cursor-pointer">
              Perguntar de novo
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
