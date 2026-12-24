import React, { useState, useMemo } from 'react';
import { Bug, Check, ChevronRight, CheckCircle2, Copy, Search, SearchX, Terminal, X } from 'lucide-react';
import { LogAnalysisSummary, LogExceptionType } from '../../../shared/types';
import { analyzeLogText } from '../../../shared/logAnalyzerUtils';
import { IconButton } from './ui/IconButton';
import { EmptyState, UI_BUTTON_CLASS } from './ui/LoadState';
import { Modal } from './ui/Modal';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';

interface LogExceptionAnalyzerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  lines: string[];
  onScrollToLine?: (lineIndex: number) => void;
}

type ExceptionFilter = LogExceptionType | 'ALL';

const DANGER = 'bg-danger/10 text-danger border-danger/30';
const WARNING = 'bg-warning/10 text-warning border-warning/30';
const INFO = 'bg-info/10 text-info border-info/30';

const TYPE_BADGES: Partial<Record<LogExceptionType, { label: string; tone: string }>> = {
  ORA: { label: 'Oracle', tone: DANGER },
  OOM: { label: 'Memória', tone: DANGER },
  NPE: { label: 'NullPointer', tone: WARNING },
  BUNDLE: { label: 'OSGi', tone: WARNING },
  CLASS_NOT_FOUND: { label: 'Classe ausente', tone: WARNING },
  LINK_COMM: { label: 'Rede', tone: INFO }
};
const DEFAULT_BADGE = { label: 'Exceção', tone: 'bg-muted text-muted-foreground border-border' };

export const LogExceptionAnalyzerDrawer: React.FC<LogExceptionAnalyzerDrawerProps> = ({
  isOpen,
  onClose,
  lines,
  onScrollToLine
}) => {
  const [filterType, setFilterType] = useState<ExceptionFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const { copy: copyToClipboard, copiedKey: copyFeedback } = useCopyToClipboard(2000);

  const summary: LogAnalysisSummary = useMemo(() => analyzeLogText(lines), [lines]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summary.matches.filter((m) => {
      if (filterType !== 'ALL' && m.type !== filterType) return false;
      if (!q) return true;
      return [m.code, m.title, m.message, m.explanation].some((text) => text?.toLowerCase().includes(q));
    });
  }, [summary, filterType, searchQuery]);

  const filters: { type: ExceptionFilter; label: string; count: number }[] = [
    { type: 'ALL', label: 'Todas', count: summary.totalErrors },
    { type: 'ORA', label: 'Oracle', count: summary.oraErrorsCount },
    { type: 'OOM', label: 'Memória', count: summary.oomCount },
    { type: 'NPE', label: 'NullPointer', count: summary.npeCount },
    { type: 'BUNDLE', label: 'OSGi', count: summary.bundleErrorsCount }
  ];

  const clearFilter = () => {
    setFilterType('ALL');
    setSearchQuery('');
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      bare
      placement="right"
      closeOnBackdrop={false}
      ariaLabel="Exceções no log"
      panelClassName="relative w-full max-w-xl h-full bg-card border-l border-border shadow-lg flex flex-col animate-in slide-in-from-right duration-200"
    >
      <div className="p-3.5 border-b border-border flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Bug className="w-5 h-5 text-danger shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">Exceções no log</h3>
            <p className="text-xs text-muted-foreground">O que o Hub reconheceu nas linhas carregadas.</p>
          </div>
        </div>
        <IconButton size="sm" label="Fechar exceções" icon={<X className="w-4 h-4" />} onClick={onClose} />
      </div>

      <div role="group" aria-label="Tipo de exceção" className="p-2.5 border-b border-border flex flex-wrap gap-1 shrink-0">
        {filters
          .filter(({ type, count }) => type === 'ALL' || type === filterType || count > 0)
          .map(({ type, label, count }) => (
            <button
              key={type}
              type="button"
              aria-pressed={filterType === type}
              onClick={() => setFilterType(type)}
              className={`px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                filterType === type ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
            >
              {label} ({count})
            </button>
          ))}
      </div>

      <div className="p-2.5 border-b border-border shrink-0">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
          <input
            type="text"
            aria-label="Buscar nas exceções"
            placeholder="Código (ORA-00942) ou texto"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 bg-background border border-input rounded-lg pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
        {filteredMatches.length === 0 ? (
          summary.totalErrors > 0 ? (
            <EmptyState
              icon={SearchX}
              title="Nenhuma exceção com esse filtro"
              action={
                <button type="button" onClick={clearFilter} className={UI_BUTTON_CLASS}>
                  Limpar filtro
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={CheckCircle2}
              title="Nenhuma exceção reconhecida"
              description="Não há erro conhecido de Oracle, Java, OSGi ou memória nas linhas carregadas."
            />
          )
        ) : (
          filteredMatches.map((err) => {
            const badge = TYPE_BADGES[err.type] ?? DEFAULT_BADGE;
            return (
              <div key={err.id} className="p-3 bg-background border border-border rounded-lg space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-semibold px-1.5 rounded border ${badge.tone}`}>{badge.label}</span>
                    <span className="text-xs font-bold text-foreground font-mono">{err.code}</span>
                  </div>
                  {onScrollToLine && (
                    <button
                      type="button"
                      onClick={() => {
                        onScrollToLine(err.lineIndex);
                        onClose();
                      }}
                      className="text-xs text-primary hover:underline flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                    >
                      Ir para a linha {err.lineIndex + 1}
                      <ChevronRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold text-foreground">{err.title}</h4>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{err.explanation}</p>
                </div>

                <div className="p-2 bg-muted rounded text-2xs font-mono text-foreground break-all select-all">{err.rawLine}</div>

                {err.suggestedCommands && err.suggestedCommands.length > 0 && (
                  <div className="pt-1.5 border-t border-border space-y-1">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                      <Terminal className="w-3 h-3" aria-hidden="true" /> Para investigar
                    </span>
                    {err.suggestedCommands.map((cmd, index) => {
                      const key = `${err.id}_${index}`;
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-2 p-1.5 bg-muted/50 border border-border rounded text-2xs font-mono"
                        >
                          <span className="text-foreground select-all break-all">{cmd}</span>
                          <IconButton
                            size="sm"
                            label="Copiar comando"
                            icon={
                              copyFeedback === key ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />
                            }
                            onClick={() => copyToClipboard(cmd, key)}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
};
