import React, { useRef, useState } from 'react';
import { ArrowRightLeft, Download, FileText, FolderOpen, Globe } from 'lucide-react';
import type { SpecFormat } from '../../../utils/swagger/specTypes';

interface SwaggerToolbarProps {
  format: SpecFormat;
  onOpenFile: (file: File) => void;
  onImportUrl: (url: string) => Promise<boolean>;
  onDownload: () => void;
  onConvert: () => void;
  onLoadExample: () => void;
}

const BUTTON =
  'inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-foreground transition-colors cursor-pointer hover:bg-muted';

export const SwaggerToolbar: React.FC<SwaggerToolbarProps> = ({
  format,
  onOpenFile,
  onImportUrl,
  onDownload,
  onConvert,
  onLoadExample
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const importUrl = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!url?.trim()) return;
    setIsImporting(true);
    const imported = await onImportUrl(url.trim());
    setIsImporting(false);
    if (imported) setUrl(null);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-card px-3 py-2">
      <input
        ref={fileRef}
        type="file"
        accept=".json,.yaml,.yml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onOpenFile(file);
          e.target.value = '';
        }}
      />
      <button type="button" className={BUTTON} onClick={() => fileRef.current?.click()}>
        <FolderOpen className="w-3.5 h-3.5" /> Abrir arquivo
      </button>
      <button type="button" className={BUTTON} onClick={() => setUrl(url === null ? '' : null)} aria-expanded={url !== null}>
        <Globe className="w-3.5 h-3.5" /> Importar URL
      </button>
      <button type="button" className={BUTTON} onClick={onDownload}>
        <Download className="w-3.5 h-3.5" /> Salvar {format === 'json' ? 'JSON' : 'YAML'}
      </button>
      <button type="button" className={BUTTON} onClick={onConvert}>
        <ArrowRightLeft className="w-3.5 h-3.5" /> Converter para {format === 'json' ? 'YAML' : 'JSON'}
      </button>
      <button type="button" className={BUTTON} onClick={onLoadExample}>
        <FileText className="w-3.5 h-3.5" /> Exemplo
      </button>
      {url !== null && (
        <form onSubmit={importUrl} className="flex w-full gap-1.5">
          <input
            autoFocus
            aria-label="URL da especificação"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://{{host}}:{{port}}/v2/api-docs"
            spellCheck={false}
            className="flex-1 rounded-md border border-input bg-background px-2 py-1 font-mono text-xs text-foreground"
          />
          <button type="submit" className={BUTTON} disabled={isImporting}>
            {isImporting ? 'Importando...' : 'Importar'}
          </button>
        </form>
      )}
    </div>
  );
};
