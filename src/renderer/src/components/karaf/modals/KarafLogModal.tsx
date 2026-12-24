import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Terminal, X, Search, RotateCw } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { LogPre } from '../../ui/LogPre';
import { EmptyState, LoadState } from '../../ui/LoadState';
import { useLineFilter } from '../../../hooks/useLineFilter';
import { DEFAULT_LOG_LINES, parseLogLineCount } from '../../../utils/karafLogLines';

interface KarafLogModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KarafLogModal: React.FC<KarafLogModalProps> = ({
  isOpen,
  onClose
}) => {
  const [karafLog, setKarafLog] = useState('');
  const [isLoadingLog, setIsLoadingLog] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [logLines, setLogLines] = useState(DEFAULT_LOG_LINES);
  const [linesDraft, setLinesDraft] = useState(String(DEFAULT_LOG_LINES));
  // Cada leitura abre um cliente SSH e pode demorar: só a última pedida vale.
  const requestIdRef = useRef(0);
  const { query: logSearch, setQuery: setLogSearch, filtered: filteredKarafLog } = useLineFilter(karafLog);

  const fetchLog = useCallback(async (lines: number) => {
    if (!window.electronAPI?.getKarafLog) return;
    const requestId = ++requestIdRef.current;
    setIsLoadingLog(true);
    try {
      const res = await window.electronAPI.getKarafLog(lines);
      if (requestId !== requestIdRef.current) return;
      if (res?.success === false) {
        setLoadError(res.output || 'O Karaf não respondeu.');
      } else {
        setKarafLog(res?.output || '');
        setLoadError(null);
      }
    } catch (err: any) {
      if (requestId === requestIdRef.current) setLoadError(err?.message || String(err));
    } finally {
      if (requestId === requestIdRef.current) setIsLoadingLog(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) void fetchLog(logLines);
  }, [isOpen, logLines, fetchLog]);

  if (!isOpen) return null;

  /** Aplica o número digitado. Valor novo lê o log pelo efeito; o mesmo valor só relê quando pedido. */
  const commitLines = (forceRead: boolean) => {
    const next = parseLogLineCount(linesDraft, logLines);
    setLinesDraft(String(next));
    if (next !== logLines) setLogLines(next);
    else if (forceRead) void fetchLog(next);
  };

  return (
    <Modal
      open
      onClose={onClose}
      bare
      panelClassName="bg-card border border-border rounded-xl shadow-lg w-full max-w-5xl xl:max-w-6xl h-[88vh] flex flex-col overflow-hidden animate-fade-in relative"
      closeOnBackdrop={false}
    >
      <div className="p-4 border-b border-border flex items-center justify-between bg-muted/70 shrink-0">
        <div className="flex items-center space-x-2.5">
          <Terminal className="w-5 h-5 text-muted-foreground" />
          <h4 className="text-sm font-bold text-foreground">Log do Karaf</h4>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition cursor-pointer"
          title="Fechar"
          aria-label="Fechar o log do Karaf"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-border/70 flex flex-wrap items-center gap-2 shrink-0">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={logSearch}
            onChange={(e) => setLogSearch(e.target.value)}
            placeholder="Filtrar linhas do log"
            className="w-full bg-background border border-input rounded-[10px] pl-8 pr-2 py-2.5 text-sm text-foreground focus:outline-hidden focus:border-primary font-mono"
          />
        </div>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>Últimas</span>
          <input
            type="number"
            min={1}
            max={5000}
            value={linesDraft}
            onChange={(e) => setLinesDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitLines(true);
            }}
            onBlur={() => commitLines(false)}
            className="w-20 bg-background border border-border rounded-lg px-2 py-1.5 text-foreground focus:outline-hidden focus:border-primary font-mono"
          />
          <span>entradas</span>
        </label>
        <button
          type="button"
          // Sem isto, o clique tiraria o foco do campo antes e leria o log duas vezes.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => commitLines(true)}
          disabled={isLoadingLog}
          className="px-3 py-1.5 bg-card hover:bg-muted border border-border rounded-lg text-xs font-bold text-foreground flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
        >
          <RotateCw className={`w-3.5 h-3.5 ${isLoadingLog ? 'animate-spin text-primary' : ''}`} />
          <span>Atualizar</span>
        </button>
      </div>

      <div className="flex-1 overflow-auto p-3 bg-background">
        <LoadState
          loading={isLoadingLog}
          loadingLabel="Lendo o log do Karaf…"
          error={loadError}
          errorTitle="Não foi possível ler o log do Karaf"
          onRetry={() => void fetchLog(logLines)}
          isEmpty={!filteredKarafLog}
          empty={
            <EmptyState
              icon={Terminal}
              title={karafLog ? `Nenhuma linha com "${logSearch}"` : 'O log do Karaf está vazio'}
            />
          }
        >
          <LogPre text={filteredKarafLog} className="text-foreground overflow-x-auto min-w-full" />
        </LoadState>
      </div>
    </Modal>
  );
};
