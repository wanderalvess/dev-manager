import React from 'react';
import { LogFontSize } from './LogLine';
import { LogSearchMode, LogContextLines } from '../../utils/logsSearchUtils';

interface LogsFooterProps {
  visibleCount: number;
  totalCount: number;
  filterText: string;
  invertFilter: boolean;
  searchMode?: LogSearchMode;
  matchCount?: number;
  contextLines?: LogContextLines;
  fontSize: LogFontSize;
  initialLinesCount: number;
  onFontSizeChange: (size: LogFontSize) => void;
  onInitialLinesChange: (count: number) => void;
}

const FONT_OPTIONS: { size: LogFontSize; label: string; name: string }[] = [
  { size: 'xs', label: 'P', name: 'Texto pequeno' },
  { size: 'sm', label: 'M', name: 'Texto médio' },
  { size: 'base', label: 'G', name: 'Texto grande' }
];

const INITIAL_LINES_OPTIONS = [100, 300, 500, 1000, 2000];

export const LogsFooter: React.FC<LogsFooterProps> = ({
  visibleCount,
  totalCount,
  filterText,
  invertFilter,
  searchMode = 'find',
  matchCount = 0,
  contextLines = 0,
  fontSize,
  initialLinesCount,
  onFontSizeChange,
  onInitialLinesChange
}) => (
  <div className="bg-card border-t border-border px-3 py-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-2xs text-muted-foreground shrink-0 select-none">
    <div className="flex items-center gap-3 min-w-0">
      <span className="tabular-nums whitespace-nowrap">
        <strong className="text-foreground">{visibleCount}</strong> de {totalCount} linhas
      </span>
      {filterText && (
        <span className="text-warning truncate max-w-sm">
          {searchMode === 'find'
            ? `Localizar: "${filterText}" (${matchCount} ocorrência${matchCount === 1 ? '' : 's'})`
            : `Filtro: "${filterText}" ${invertFilter ? '(invertido)' : ''} ${
                contextLines > 0 ? `(±${contextLines} linhas de contexto)` : ''
              }`}
        </span>
      )}
    </div>

    <div className="flex items-center gap-3">
      <div role="group" aria-label="Tamanho do texto" className="flex items-center gap-1">
        <span>Tamanho do texto</span>
        {FONT_OPTIONS.map(({ size, label, name }) => (
          <button
            key={size}
            type="button"
            aria-label={name}
            aria-pressed={fontSize === size}
            title={name}
            onClick={() => onFontSizeChange(size)}
            className={`px-1.5 py-0.5 rounded cursor-pointer ${
              fontSize === size ? 'bg-primary/15 text-primary font-bold' : 'hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-1.5 border-l border-border pl-3">
        Linhas ao abrir
        <select
          value={initialLinesCount}
          onChange={(e) => onInitialLinesChange(Number(e.target.value))}
          className="bg-card border border-border rounded px-1.5 py-0.5 text-foreground focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          {INITIAL_LINES_OPTIONS.map((count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
        </select>
      </label>
    </div>
  </div>
);
