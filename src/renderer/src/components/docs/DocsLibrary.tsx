import React, { useMemo, useState } from 'react';
import { Folder, FolderOpen } from 'lucide-react';
import type { DocFileInfo } from '../../../../shared/types';
import { ALL_SOURCES_FILTER, countFilesBySource, docFileFolder, groupFilesByFolder } from '../../utils/docsPageUtils';
import { DocsCatalog } from './DocsCatalog';
import { DocsReaderPane } from './DocsReaderPane';

interface DocsLibraryProps {
  /** Todos os arquivos indexados (sem filtro). */
  allFiles: DocFileInfo[];
  /** Arquivos já filtrados por fonte e nome. */
  files: DocFileInfo[];
  sourceFilter: string;
  fileFilter: string;
  onSourceFilterChange: (value: string) => void;
  onFileFilterChange: (value: string) => void;
  /** Abre o leitor em tela cheia. */
  onOpenPreview: (filePath: string, title: string) => void;
  onAskAbout: (title: string) => void;
  onOpenInEditor: (filePath: string) => void;
  onOpenInFolder: (filePath: string) => void;
}

/** Biblioteca: fontes como filtros, árvore de pastas e a lista de documentos (a leitura abre no leitor Markdown). */
export const DocsLibrary: React.FC<DocsLibraryProps> = ({
  allFiles,
  files,
  sourceFilter,
  fileFilter,
  onSourceFilterChange,
  onFileFilterChange,
  onOpenPreview,
  onAskAbout,
  onOpenInEditor,
  onOpenInFolder
}) => {
  const [selected, setSelected] = useState<{ id: string; title: string } | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const sources = useMemo(() => countFilesBySource(allFiles), [allFiles]);
  const folders = useMemo(() => groupFilesByFolder(files), [files]);
  const activeFolder = folder && folders.some((f) => f.folder === folder) ? folder : null;
  const visible = activeFolder ? files.filter((f) => docFileFolder(f) === activeFolder) : files;

  const chip = (label: string, count: number, active: boolean, onClick: () => void) => (
    <button
      key={label}
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full border text-2xs font-semibold cursor-pointer transition-colors ${
        active ? 'bg-primary/15 border-primary/50 text-foreground' : 'border-border text-muted-foreground hover:text-foreground'
      }`}
    >
      {label} <span className="font-medium text-muted-foreground">{count}</span>
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por fonte">
        {chip('Todas', allFiles.length, sourceFilter === ALL_SOURCES_FILTER, () => {
          setFolder(null);
          onSourceFilterChange(ALL_SOURCES_FILTER);
        })}
        {sources.map((s) =>
          chip(s.label, s.count, sourceFilter === s.label, () => {
            setFolder(null);
            onSourceFilterChange(s.label);
          })
        )}
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        {folders.length > 1 && (
          <aside aria-label="Pastas" className="md:w-52 shrink-0 space-y-0.5">
            {[{ folder: null as string | null, count: files.length }, ...folders].map(({ folder: name, count }) => {
              const active = activeFolder === name;
              const Icon = active ? FolderOpen : Folder;
              return (
                <button
                  key={name ?? '__all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFolder(name)}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer ${
                    active ? 'bg-muted text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-primary' : ''}`} />
                  <span className="flex-1 truncate">{name ?? 'Todas as pastas'}</span>
                  <span className="text-2xs">{count}</span>
                </button>
              );
            })}
          </aside>
        )}
        <div className={selected ? 'md:w-80 lg:w-96 shrink-0 min-w-0' : 'flex-1 min-w-0'}>
          <DocsCatalog
            files={visible}
            fileFilter={fileFilter}
            onFileFilterChange={onFileFilterChange}
            onOpenPreview={(id, title) => setSelected({ id, title })}
            onOpenInEditor={onOpenInEditor}
            onOpenInFolder={onOpenInFolder}
            selectedId={selected?.id ?? null}
            compact={!!selected}
          />
        </div>
        {selected && (
          <div className="flex-1 min-w-0 md:sticky md:top-0 md:self-start">
            <DocsReaderPane
              filePath={selected.id}
              title={selected.title}
              onClose={() => setSelected(null)}
              onOpenInEditor={onOpenInEditor}
              onOpenInFolder={onOpenInFolder}
              onExpand={onOpenPreview}
              onAsk={onAskAbout}
            />
          </div>
        )}
      </div>
    </div>
  );
};
