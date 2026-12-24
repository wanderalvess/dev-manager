import React from 'react';
import { Check, Copy } from 'lucide-react';
import { RealtimeLogSource, LogWatchStatus } from '../../../../shared/types';
import { formatFileSize } from '../../utils/logsFilterUtils';
import { IconButton } from '../ui/IconButton';

interface LogsFileBarProps {
  sources: RealtimeLogSource[];
  activeSource: RealtimeLogSource;
  status: LogWatchStatus | null;
  copyFeedback: string | null;
  onSelectSource: (id: string) => void;
  onCopyPath: () => void;
}

/** Qual arquivo está aberto: escolha entre os cadastrados, caminho, tamanho e última gravação. */
export const LogsFileBar: React.FC<LogsFileBarProps> = ({
  sources,
  activeSource,
  status,
  copyFeedback,
  onSelectSource,
  onCopyPath
}) => (
  <div className="bg-card border-b border-border px-3 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shrink-0">
    <div
      role="group"
      aria-label="Arquivo de log aberto"
      data-tour="selecionar-fonte-log"
      className="flex flex-wrap items-center gap-1 bg-muted p-0.5 rounded-lg border border-border"
    >
      {sources.map((source) => (
        <button
          key={source.id}
          type="button"
          aria-pressed={source.id === activeSource.id}
          onClick={() => onSelectSource(source.id)}
          title={source.filePath}
          className={`px-3 py-1 rounded-md text-sm font-medium transition-colors cursor-pointer ${
            source.id === activeSource.id ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {source.name}
        </button>
      ))}
    </div>

    <div className="flex items-center gap-2 min-w-0 text-2xs font-mono text-muted-foreground">
      <span className="truncate" title={activeSource.filePath}>
        {activeSource.filePath}
      </span>
      <IconButton
        size="sm"
        label="Copiar o caminho do arquivo"
        icon={copyFeedback === 'path' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
        onClick={onCopyPath}
      />
      {status?.exists && (
        <span className="shrink-0 tabular-nums">
          {formatFileSize(status.fileSizeBytes)}
          {status.lastModified && ` · gravado às ${new Date(status.lastModified).toLocaleTimeString('pt-BR')}`}
        </span>
      )}
    </div>
  </div>
);
