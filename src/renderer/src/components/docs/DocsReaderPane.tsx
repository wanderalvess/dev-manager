import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FolderOpen, Maximize2, MessageSquare, X } from 'lucide-react';
import { MarkdownBlocks } from '../markdown/MarkdownBlocks';
import { parseMarkdownBlocks } from '../../utils/markdownReaderParser';
import { describeDocContent, isLocalDoc } from '../../utils/docsPageUtils';
import { getDocFileDisplayMeta } from '../../utils/docsFileMeta';

interface DocsReaderPaneProps {
  filePath: string;
  title: string;
  onClose: () => void;
  onOpenInEditor: (filePath: string) => void;
  onOpenInFolder: (filePath: string) => void;
  /** Abre o leitor em tela cheia (com sumário e busca no texto). */
  onExpand: (filePath: string, title: string) => void;
  /** Leva o usuário ao chat, já perguntando sobre este documento. */
  onAsk: (title: string) => void;
}

/** Leitura do documento ao lado da lista, sem sair de Documentos. */
export const DocsReaderPane: React.FC<DocsReaderPaneProps> = ({ filePath, title, onClose, onOpenInEditor, onOpenInFolder, onExpand, onAsk }) => {
  const [content, setContent] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [copiedCodeIndex, setCopiedCodeIndex] = useState<number | null>(null);
  const { fileName } = getDocFileDisplayMeta(title);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    const read = window.electronAPI?.readDocContent;
    const load = read ? read(filePath) : Promise.resolve('(Visualizador não disponível no ambiente web)');
    load
      .then((text) => !cancelled && setContent(describeDocContent(text)))
      .catch((err: unknown) => !cancelled && setContent(`Erro ao ler arquivo: ${err instanceof Error ? err.message : String(err)}`))
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [filePath]);

  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);
  const iconBtn = 'p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer';

  return (
    <article aria-label={`Leitura de ${fileName}`} className="rounded-[14px] border border-border bg-card flex flex-col min-h-[320px] max-h-[calc(100vh-15rem)]">
      <header className="flex items-center gap-2 px-4 py-3 border-b border-border shrink-0">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-foreground truncate" title={fileName}>{fileName}</div>
          <div className="text-2xs font-mono text-muted-foreground truncate" title={title}>{title}</div>
        </div>
        <button type="button" onClick={() => onAsk(title)} className="px-2.5 py-1.5 rounded-lg border border-primary/40 text-primary text-2xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-primary/10">
          <MessageSquare className="w-3.5 h-3.5" /> Perguntar sobre este doc
        </button>
        <button type="button" onClick={() => onExpand(filePath, title)} className={iconBtn} title="Abrir em tela cheia" aria-label="Abrir em tela cheia"><Maximize2 className="w-3.5 h-3.5" /></button>
        {isLocalDoc(filePath) && (
          <>
            <button type="button" onClick={() => onOpenInEditor(filePath)} className={iconBtn} title="Abrir no editor padrão" aria-label="Abrir no editor padrão"><ExternalLink className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => onOpenInFolder(filePath)} className={iconBtn} title="Revelar na pasta" aria-label="Revelar na pasta"><FolderOpen className="w-3.5 h-3.5" /></button>
          </>
        )}
        <button type="button" onClick={onClose} className={iconBtn} title="Fechar leitura" aria-label="Fechar leitura"><X className="w-3.5 h-3.5" /></button>
      </header>
      <div className="flex-1 overflow-y-auto px-5 py-4 text-[13px] select-text">
        {isLoading ? (
          <div className="py-12 flex justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" role="status" aria-label="Carregando documento" />
          </div>
        ) : (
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
        )}
      </div>
    </article>
  );
};
