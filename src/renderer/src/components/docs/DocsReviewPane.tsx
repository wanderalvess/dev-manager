import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Upload } from 'lucide-react';
import type { KbCodeScan, KbGeneratedDoc, KbPublishCodeResult } from '../../../../shared/knowledgeBaseTypes';
import { MarkdownBlocks } from '../markdown/MarkdownBlocks';
import { parseMarkdownBlocks } from '../../utils/markdownReaderParser';
import { stripFrontmatter } from '../../utils/codeDocsView';
import { OPENWIKI_EDIT_WARNING } from '../../utils/openWikiView';

interface DocsReviewPaneProps {
  scan: KbCodeScan;
  preview: KbGeneratedDoc | null;
  edited: Record<string, string>;
  onEdit: (id: string, text: string) => void;
  onRestore: (id: string) => void;
  editing: boolean;
  onToggleEditing: () => void;
  selectedCount: number;
  published: KbPublishCodeResult | null;
  imported: string | null;
  busy: 'scan' | 'folder' | 'publish' | 'import' | null;
  onPublish: () => void;
  onImportNow: () => void;
  onGoLinks: () => void;
}

/** Revisão de um documento da varredura (formatado ou em edição) e o rodapé de publicar e importar. */
export const DocsReviewPane: React.FC<DocsReviewPaneProps> = ({
  scan, preview, edited, onEdit, onRestore, editing, onToggleEditing, selectedCount, published, imported, busy, onPublish, onImportNow, onGoLinks
}) => {
  const [copied, setCopied] = useState<number | null>(null);
  const shownContent = preview ? (edited[preview.id] ?? preview.content) : '';
  const blocks = useMemo(() => parseMarkdownBlocks(stripFrontmatter(shownContent)), [shownContent]);

  return (
    <article aria-label="Revisão" className="flex-1 min-w-0 min-h-[440px] @3xl:min-h-0 flex flex-col rounded-[14px] border border-border bg-card">
      {preview && (
        <>
          <header className="px-4 py-3 border-b border-border shrink-0">
            {preview.url ? (
              <>
                <div className="text-sm font-bold font-mono text-foreground">{preview.method} {preview.url}</div>
                <div className="text-2xs text-muted-foreground">{preview.controller} · {preview.sourceFile}</div>
              </>
            ) : (
              <>
                <div className="text-sm font-bold text-foreground">{preview.title}</div>
                <div className="text-2xs text-muted-foreground font-mono">{preview.sourceFile}</div>
              </>
            )}
            <div className="mt-2 flex items-center gap-3 text-2xs">
              <button type="button" onClick={onToggleEditing} className="font-semibold text-primary hover:underline cursor-pointer">
                {editing ? 'Ver formatado' : 'Editar texto'}
              </button>
              {preview.id in edited && (
                <>
                  <span className="font-semibold text-warning">editado</span>
                  <button type="button" onClick={() => onRestore(preview.id)} className="font-semibold text-muted-foreground hover:text-foreground cursor-pointer">
                    Restaurar rascunho
                  </button>
                </>
              )}
            </div>
            {editing && scan.source === 'openwiki' && (
              <div role="note" className="mt-2 flex items-start gap-1.5 rounded-lg border border-warning/40 bg-warning/5 px-2.5 py-1.5 text-2xs text-foreground">
                <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" />
                <span>{OPENWIKI_EDIT_WARNING}</span>
              </div>
            )}
          </header>
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 text-[13px]">
            {editing ? (
              <textarea
                aria-label="Texto do documento"
                value={shownContent}
                onChange={(e) => onEdit(preview.id, e.target.value)}
                className="w-full h-full min-h-[320px] resize-none rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground outline-none focus:border-primary"
              />
            ) : (
              <MarkdownBlocks
                blocks={blocks}
                searchTerm=""
                copiedCodeIndex={copied}
                onCopyCode={(code, i) => {
                  void navigator.clipboard.writeText(code);
                  setCopied(i);
                  setTimeout(() => setCopied(null), 2000);
                }}
              />
            )}
          </div>
        </>
      )}
      <footer className="shrink-0 border-t border-border px-4 py-3 flex flex-wrap items-center gap-3">
        {!published ? (
          <>
            <span className="text-xs text-muted-foreground flex-1 min-w-[200px]">{selectedCount} de {scan.docs.length} selecionado(s). Vai para <code className="font-mono">docs/Documentação do Código/{scan.module}/</code> na pasta do prompt-hub.</span>
            <button type="button" onClick={onPublish} disabled={selectedCount === 0 || busy !== null} className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer">
              {busy === 'publish' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Publicar {selectedCount} na pasta
            </button>
          </>
        ) : (
          <>
            <span className="text-xs text-foreground flex-1 min-w-[220px] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
              {published.written} arquivo(s) gravado(s) em <code className="font-mono">{published.root}</code>. {imported ?? 'Importe para o servidor receber os documentos.'}
            </span>
            {!imported && (
              <button type="button" onClick={onImportNow} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer">
                {busy === 'import' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Importar agora
              </button>
            )}
            {imported && (
              <button type="button" onClick={onGoLinks} className="text-xs font-semibold text-primary hover:underline cursor-pointer">Ligar ao TDN em Vínculos →</button>
            )}
          </>
        )}
      </footer>
    </article>
  );
};
