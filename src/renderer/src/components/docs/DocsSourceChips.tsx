import React, { useMemo } from 'react';
import type { DocFileInfo } from '../../../../shared/types';
import { ALL_SOURCES_FILTER, countFilesBySource } from '../../utils/docsPageUtils';

interface DocsSourceChipsProps {
  files: DocFileInfo[];
  value: string;
  onChange: (value: string) => void;
}

/** Filtro por fonte, para a lista e para a busca. Com uma fonte só não há o que filtrar. */
export const DocsSourceChips: React.FC<DocsSourceChipsProps> = ({ files, value, onChange }) => {
  const sources = useMemo(() => countFilesBySource(files), [files]);
  if (sources.length < 2) return null;
  return (
    <div className="shrink-0 flex flex-wrap gap-2" role="group" aria-label="Filtrar por fonte" data-tour="source-filter-select">
      {[{ id: ALL_SOURCES_FILTER, label: 'Todas as fontes', count: files.length }, ...sources.map((s) => ({ id: s.label, ...s }))].map((s) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={value === s.id}
          onClick={() => onChange(s.id)}
          className={`px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
            value === s.id ? 'bg-primary/15 border-primary/50 text-foreground' : 'border-border text-muted-foreground hover:text-foreground'
          }`}
        >
          {s.label} <span className="font-medium text-muted-foreground">{s.count}</span>
        </button>
      ))}
    </div>
  );
};
