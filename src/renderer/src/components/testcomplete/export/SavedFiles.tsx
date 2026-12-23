import React from 'react';
import { CheckCircle2, Copy, ExternalLink, FolderOpen } from 'lucide-react';
import type { ExportFiles } from '../../../hooks/testcomplete/useExportFiles';
import { BUTTON_CLASS } from '../Section';

const nameOf = (filePath: string) => filePath.split(/[\\/]/).pop() ?? filePath;

export const SavedFiles: React.FC<{ files: ExportFiles }> = ({ files }) => (
  <div className="space-y-3" role="status">
    <p className="flex items-center gap-2 text-sm text-foreground">
      <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
      <span className="[overflow-wrap:anywhere]">
        {files.savedPaths.length === 1 ? 'Arquivo gravado' : `${files.savedPaths.length} arquivos gravados`} em {files.directory}
      </span>
    </p>
    <ul className="divide-y divide-border rounded-lg border border-border">
      {files.savedPaths.map((filePath) => (
        <li key={filePath} className="flex flex-wrap items-center gap-2 px-3 py-2">
          <span className="mr-auto min-w-0 [overflow-wrap:anywhere] text-xs font-medium text-foreground">{nameOf(filePath)}</span>
          <button type="button" onClick={() => files.open(filePath)} className={BUTTON_CLASS}>
            <ExternalLink className="w-3.5 h-3.5" /> Abrir
          </button>
          <button type="button" onClick={() => files.showInFolder(filePath)} className={BUTTON_CLASS}>
            <FolderOpen className="w-3.5 h-3.5" /> Abrir pasta
          </button>
          <button type="button" onClick={() => files.copyPath(filePath)} className={BUTTON_CLASS}>
            <Copy className="w-3.5 h-3.5" /> Copiar caminho
          </button>
        </li>
      ))}
    </ul>
  </div>
);
