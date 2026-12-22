import React from 'react';
import { BookOpen, GitCompare, MessageSquare, PenLine, Settings, type LucideIcon } from 'lucide-react';
import type { DocsIndexStatus } from '../../../../shared/types';
import { DOCS_AREAS, docsAreaOf, type DocsArea, type DocsAreaSpec, type DocsSection } from '../../utils/docsAreas';

const ICONS: Record<DocsArea, LucideIcon> = {
  documents: BookOpen,
  ask: MessageSquare,
  write: PenLine,
  compare: GitCompare,
  settings: Settings
};

interface DocsSidebarProps {
  section: DocsSection;
  onOpenArea: (area: DocsAreaSpec) => void;
  status: DocsIndexStatus | null;
  isIndexing: boolean;
}

/** Menu lateral da Documentação: uma área por tarefa; a configuração fica no rodapé. */
export const DocsSidebar: React.FC<DocsSidebarProps> = ({ section, onOpenArea, status, isIndexing }) => {
  const current = docsAreaOf(section).id;
  const files = status?.totalFiles ?? 0;

  const item = (area: DocsAreaSpec, extra = '') => {
    const Icon = ICONS[area.id];
    const active = current === area.id;
    return (
      <button
        key={area.id}
        type="button"
        aria-current={active ? 'page' : undefined}
        onClick={() => onOpenArea(area)}
        className={`flex items-start gap-2.5 px-3 py-2.5 rounded-[10px] border text-left cursor-pointer transition-colors shrink-0 ${extra} ${
          active ? 'bg-card border-border text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40'
        }`}
      >
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-primary' : ''}`} />
        <span className="min-w-0">
          <span className={`block text-sm whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>{area.label}</span>
          <span className="hidden md:block text-2xs text-muted-foreground">{area.hint}</span>
        </span>
      </button>
    );
  };

  return (
    <nav
      data-tour="docs-mode-switch"
      aria-label="Áreas da documentação"
      className="shrink-0 md:w-56 flex md:flex-col gap-1 overflow-x-auto md:overflow-visible md:border-r md:border-border md:pr-3"
    >
      <div className="hidden md:block px-3 pb-2 text-2xs font-bold uppercase tracking-wider text-muted-foreground">Documentação</div>
      {DOCS_AREAS.filter((area) => area.id !== 'settings').map((area) => item(area))}
      {DOCS_AREAS.filter((area) => area.id === 'settings').map((area) => item(area, 'md:mt-auto'))}
      <div className="hidden md:flex items-center gap-1.5 px-3 pt-2 text-2xs text-muted-foreground border-t border-border">
        <span className={`w-2 h-2 rounded-full shrink-0 ${isIndexing ? 'bg-warning animate-pulse' : files > 0 ? 'bg-success' : 'bg-muted-foreground'}`} aria-hidden="true" />
        {isIndexing ? 'Atualizando documentos…' : files > 0 ? `${files} ${files === 1 ? 'documento pronto' : 'documentos prontos'}` : 'Nenhum documento ainda'}
      </div>
    </nav>
  );
};
