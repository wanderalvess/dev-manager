import React, { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react';
import {
  Terminal,
  Search,
  WrapText,
  Download,
  RefreshCw,
  Copy,
  RotateCw,
  Maximize2,
  Minimize2,
  X,
  EyeOff,
  ArrowDownToLine,
  ChevronUp,
  ChevronDown,
  ShieldCheck,
  ListFilter
} from 'lucide-react';
import type { DockerContainerInfo } from '../../../../../shared/types';
import { Modal } from '../../ui/Modal';
import {
  CONTAINER_LOG_LEVELS,
  classifyLogLines,
  countLevels,
  filterLeveledLines,
  levelTextClass,
  findMatchIndices,
  splitHighlight,
  stepMatch,
  logStartWasLost,
  type ContainerLogLevel
} from '../../../utils/containerLogLevels';
import { startOfTodayIso } from '../../../../../shared/dockerLogsSince';
import { useLiveLogStream } from '../../../hooks/containers/useLiveLogStream';
import { ContainerConsolePanel } from './ContainerConsolePanel';

export interface ContainerLogsModalProps {
  container: DockerContainerInfo;
  logs: string;
  isLoadingLogs: boolean;
  logLines: number;
  onSetLogLines: (lines: number) => void;
  logSince: string;
  onSetLogSince: (since: string) => void;
  onRefreshLogs: (silent?: boolean) => void;
  onDownloadLogs: (text?: string) => void;
  onCopyLogs: (text?: string) => void;
  onCopyForSupport: (text?: string) => void;
  /** Aba inicial: Logs ou Console. */
  initialTab?: 'logs' | 'console';
  onCopyText: (text: string, key: string) => void;
  onStartContainer: () => void;
  copyFeedback: string | null;
  onClose: () => void;
}

const FONT_SIZES = [11, 12, 13, 14, 16, 18];
const FONT_KEY = 'containers.logs.fontSize';
const HIDE_VERBOSE_KEY = 'containers.logs.hideVerbose';
const VERBOSE: ContainerLogLevel[] = ['DEBUG', 'TRACE'];
/** Linhas renderizadas no máximo; o filtro age sobre todas, a tela mostra as últimas. */
const MAX_RENDERED = 5000;

const LEVEL_CHIP: Record<ContainerLogLevel, string> = {
  ERROR: 'text-danger border-danger/40 bg-danger/10',
  WARN: 'text-warning border-warning/40 bg-warning/10',
  INFO: 'text-foreground border-border bg-muted/60',
  DEBUG: 'text-muted-foreground border-border bg-muted/40',
  TRACE: 'text-muted-foreground border-border bg-muted/40'
};

function readNumber(key: string, fallback: number): number {
  const v = Number(window.localStorage.getItem(key));
  return FONT_SIZES.includes(v) ? v : fallback;
}

const iconBtn =
  'p-1.5 rounded-lg border border-border/70 text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer disabled:opacity-40';

export const ContainerLogsModal: React.FC<ContainerLogsModalProps> = ({
  container,
  logs,
  isLoadingLogs,
  logLines,
  onSetLogLines,
  logSince,
  onSetLogSince,
  onRefreshLogs,
  onDownloadLogs,
  onCopyLogs,
  onCopyForSupport,
  initialTab = 'logs',
  onCopyText,
  onStartContainer,
  copyFeedback,
  onClose
}) => {
  const [tab, setTab] = useState<'logs' | 'console'>(initialTab);
  const [query, setQuery] = useState('');
  const [isLive, setIsLive] = useState(false);
  const [isWrap, setIsWrap] = useState(true);
  const [isMax, setIsMax] = useState(false);
  const [fontSize, setFontSize] = useState(() => readNumber(FONT_KEY, 12));
  const [hidden, setHidden] = useState<Set<ContainerLogLevel>>(() =>
    window.localStorage.getItem(HIDE_VERBOSE_KEY) === '1' ? new Set(VERBOSE) : new Set()
  );
  const [stickToEnd, setStickToEnd] = useState(true);
  /** true: o texto esconde as linhas que não casam; false: só destaca e navega. */
  const [onlyMatches, setOnlyMatches] = useState(true);
  const [current, setCurrent] = useState(-1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => window.localStorage.setItem(FONT_KEY, String(fontSize)), [fontSize]);
  useEffect(() => {
    const verboseHidden = VERBOSE.every((l) => hidden.has(l));
    window.localStorage.setItem(HIDE_VERBOSE_KEY, verboseHidden ? '1' : '0');
  }, [hidden]);

  const live = useLiveLogStream({
    containerId: container.id,
    enabled: isLive,
    initialText: logs,
    onPoll: () => onRefreshLogs(true)
  });
  const shownLogs = live.text ?? logs;

  const classified = useMemo(() => classifyLogLines(shownLogs ? shownLogs.split(/\r?\n/) : []), [shownLogs]);
  const counts = useMemo(() => countLevels(classified), [classified]);
  const filtered = useMemo(
    () => filterLeveledLines(classified, hidden, onlyMatches ? query : ''),
    [classified, hidden, query, onlyMatches]
  );
  const offset = Math.max(0, filtered.length - MAX_RENDERED);
  const rendered = offset ? filtered.slice(offset) : filtered;
  const matches = useMemo(() => findMatchIndices(rendered, query), [rendered, query]);
  const startLost = !logSince && logStartWasLost(classified[0]?.text, container.created, classified.length, logLines);
  const filteredText = () => filtered.map((l) => l.text).join('\n');

  // Trocar linhas ou janela de tempo busca de novo (não no primeiro render: o hook já buscou ao abrir).
  const lastQuery = useRef({ logLines, logSince });
  useEffect(() => {
    if (lastQuery.current.logLines === logLines && lastQuery.current.logSince === logSince) return;
    lastQuery.current = { logLines, logSince };
    onRefreshLogs(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logLines, logSince]);

  useEffect(() => setCurrent(-1), [query]);

  const goTo = (dir: 1 | -1) => {
    const next = stepMatch(current, matches.length, dir);
    setCurrent(next);
    if (next < 0) return;
    setStickToEnd(false);
    scrollRef.current?.querySelector(`[data-row="${matches[next]}"]`)?.scrollIntoView({ block: 'center' });
  };

  // Rola para o fim quando chega log novo, a menos que o usuário tenha subido a rolagem.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickToEnd) el.scrollTop = el.scrollHeight;
  }, [rendered, stickToEnd]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setStickToEnd(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
  };

  const toggleLevel = (level: ContainerLogLevel) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(level)) next.delete(level);
      else next.add(level);
      return next;
    });
  const verboseHidden = VERBOSE.every((l) => hidden.has(l));
  const toggleVerbose = () =>
    setHidden((prev) => {
      const next = new Set(prev);
      VERBOSE.forEach((l) => (verboseHidden ? next.delete(l) : next.add(l)));
      return next;
    });

  const fontIdx = FONT_SIZES.indexOf(fontSize);

  return (
    <Modal
      open
      onClose={onClose}
      bare
      panelClassName={`bg-card border border-border shadow-lg flex flex-col overflow-hidden animate-fade-in ${
        isMax ? 'fixed inset-0 w-screen h-screen rounded-none' : 'w-full max-w-[96vw] h-[92vh] rounded-xl'
      }`}
      closeOnBackdrop={false}
    >
      {/* Linha 1: título e ações */}
      <div className="px-4 pt-3 pb-2 flex items-center gap-2 shrink-0">
        <div className="w-6 h-6 rounded-md bg-primary/10 flex items-center justify-center text-primary">
          <Terminal className="w-3.5 h-3.5" />
        </div>
        <h3 className="text-base font-semibold text-foreground truncate">
          <span className="font-mono text-primary">{container.names.replace(/^\//, '')}</span>
        </h3>
        <span className="text-2xs text-muted-foreground font-mono bg-muted/70 px-1.5 rounded border border-border/50">
          {container.id.slice(0, 12)}
        </span>
        <div className="ml-3 flex items-center rounded-lg border border-border overflow-hidden" role="tablist">
          {(['logs', 'console'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`px-3 py-1 text-xs font-semibold cursor-pointer ${
                tab === t ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
            >
              {t === 'logs' ? 'Logs' : 'Console'}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          {tab === 'logs' && (
          <>
          <select
            value={logLines}
            onChange={(e) => onSetLogLines(Number(e.target.value))}
            title="Quantas linhas buscar do fim do log"
            className="bg-muted/70 border border-border/80 rounded-lg px-2 py-1 text-xs text-foreground focus:outline-hidden cursor-pointer"
          >
            {[200, 500, 1000, 2000, 5000].map((n) => (
              <option key={n} value={n}>
                {n} linhas
              </option>
            ))}
          </select>
          <select
            value={logSince.startsWith('20') ? 'today' : logSince}
            onChange={(e) => onSetLogSince(e.target.value === 'today' ? startOfTodayIso() : e.target.value)}
            title="Janela de tempo (docker logs --since)"
            className="bg-muted/70 border border-border/80 rounded-lg px-2 py-1 text-xs text-foreground focus:outline-hidden cursor-pointer"
          >
            <option value="">Todo o período</option>
            <option value="5m">Últimos 5 min</option>
            <option value="1h">Última 1 h</option>
            <option value="today">Hoje</option>
          </select>
          <button
            type="button"
            onClick={() => setIsLive(!isLive)}
            title={
              !isLive
                ? 'Acompanhar o log ao vivo'
                : live.status === 'streaming'
                  ? 'Ao vivo (docker logs -f). Clique para parar.'
                  : live.status === 'reconnecting'
                    ? 'O stream terminou (container parou ou reiniciou). Reconectando...'
                    : 'Atualizando a cada 3 s. Clique para parar.'
            }
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              isLive ? 'bg-success/10 text-success border-success/30' : 'bg-muted/70 text-muted-foreground border-border/70 hover:text-foreground'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-success animate-pulse' : 'bg-muted-foreground/60'}`} />
            {live.status === 'reconnecting' ? 'Reconectando' : 'Live'}
          </button>
          <button type="button" onClick={() => onRefreshLogs(false)} disabled={isLoadingLogs} title="Atualizar" aria-label="Atualizar" className={iconBtn}>
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLogs ? 'animate-spin text-primary' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onDownloadLogs(filteredText())}
            title="Baixar as linhas mostradas (com o filtro) como .log"
            aria-label="Baixar as linhas mostradas"
            className={iconBtn}
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onCopyForSupport(filteredText())}
            title="Copiar as linhas mostradas para um chamado, com senhas e tokens mascarados"
            aria-label="Copiar para suporte (mascarado)"
            className={iconBtn}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onCopyLogs(filteredText())}
            title="Copiar as linhas mostradas"
            className="flex items-center gap-1 px-2.5 py-1 text-xs bg-muted/80 hover:bg-muted text-foreground border border-border/70 rounded-lg font-semibold transition cursor-pointer"
          >
            <Copy className="w-3 h-3" />
            {copyFeedback || 'Copiar'}
          </button>
          </>
          )}
          <button
            type="button"
            onClick={() => setIsMax(!isMax)}
            title={isMax ? 'Restaurar tamanho' : 'Tela cheia'}
            aria-label={isMax ? 'Restaurar tamanho' : 'Tela cheia'}
            className={iconBtn}
          >
            {isMax ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button type="button" onClick={onClose} title="Fechar" aria-label="Fechar" className={iconBtn}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {tab === 'console' ? (
        <ContainerConsolePanel container={container} fontSize={fontSize} onCopy={onCopyText} onStartContainer={onStartContainer} />
      ) : (
      <>
      {/* Linha 2: filtro, níveis, fonte, quebra */}
      <div className="px-4 pb-2.5 flex items-center gap-2 flex-wrap border-b border-border/80 shrink-0">
        <div className="relative flex-1 min-w-[200px] max-w-xl">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-muted-foreground" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.stopPropagation();
                setQuery('');
              } else if (e.key === 'Enter') {
                e.preventDefault();
                goTo(e.shiftKey ? -1 : 1);
              }
            }}
            placeholder={onlyMatches ? 'Filtrar linhas' : 'Buscar (Enter: próxima)'}
            aria-label="Filtrar linhas do log"
            className="w-full bg-muted/70 border border-border/80 rounded-lg pl-8 pr-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary font-mono"
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlyMatches(!onlyMatches)}
          aria-pressed={onlyMatches}
          title={onlyMatches ? 'Mostrando só as linhas que casam. Clique para ver todas e só destacar.' : 'Mostrando todas as linhas. Clique para mostrar só as que casam.'}
          className={`${iconBtn} ${onlyMatches ? 'bg-primary/10 text-primary border-primary/30' : ''}`}
        >
          <ListFilter className="w-3.5 h-3.5" />
        </button>
        {query.trim() && (
          <div className="flex items-center gap-1 text-2xs text-muted-foreground">
            <span className="tabular-nums min-w-[52px] text-center">
              {matches.length ? `${current < 0 ? 0 : current + 1}/${matches.length}` : '0/0'}
            </span>
            <button type="button" onClick={() => goTo(-1)} disabled={!matches.length} title="Anterior (Shift+Enter)" aria-label="Ocorrência anterior" className={iconBtn}>
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => goTo(1)} disabled={!matches.length} title="Próxima (Enter)" aria-label="Próxima ocorrência" className={iconBtn}>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1">
          {CONTAINER_LOG_LEVELS.map((level) => {
            const off = hidden.has(level);
            return (
              <button
                key={level}
                type="button"
                onClick={() => toggleLevel(level)}
                aria-pressed={!off}
                title={off ? `Mostrar ${level}` : `Ocultar ${level}`}
                className={`px-2 py-0.5 rounded-md border text-2xs font-semibold font-mono transition cursor-pointer ${
                  off ? 'opacity-40 line-through border-border text-muted-foreground' : LEVEL_CHIP[level]
                }`}
              >
                {level} <span className="tabular-nums">{counts[level]}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={toggleVerbose}
            aria-pressed={verboseHidden}
            title="Ocultar ou mostrar DEBUG e TRACE de uma vez"
            className={`ml-1 flex items-center gap-1 px-2 py-0.5 rounded-md border text-2xs font-semibold transition cursor-pointer ${
              verboseHidden ? 'bg-primary/10 text-primary border-primary/40' : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            <EyeOff className="w-3 h-3" />
            Ocultar DEBUG/TRACE
          </button>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setFontSize(FONT_SIZES[Math.max(0, fontIdx - 1)])}
            disabled={fontIdx <= 0}
            title="Diminuir fonte"
            aria-label="Diminuir fonte"
            className={`${iconBtn} text-xs font-semibold px-2`}
          >
            A−
          </button>
          <span className="text-2xs text-muted-foreground tabular-nums w-8 text-center">{fontSize}px</span>
          <button
            type="button"
            onClick={() => setFontSize(FONT_SIZES[Math.min(FONT_SIZES.length - 1, fontIdx + 1)])}
            disabled={fontIdx >= FONT_SIZES.length - 1}
            title="Aumentar fonte"
            aria-label="Aumentar fonte"
            className={`${iconBtn} text-xs font-semibold px-2`}
          >
            A+
          </button>
          <button
            type="button"
            onClick={() => setIsWrap(!isWrap)}
            title={isWrap ? 'Desativar quebra de linha' : 'Ativar quebra de linha'}
            aria-pressed={isWrap}
            className={`${iconBtn} ${isWrap ? 'bg-primary/10 text-primary border-primary/30' : ''}`}
          >
            <WrapText className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="relative flex-1 min-h-0">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          style={{ fontSize }}
          className={`absolute inset-0 bg-[#090D14] p-4 overflow-auto font-mono select-text leading-relaxed scrollbar-thin ${
            isWrap ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'
          }`}
        >
          {isLoadingLogs ? (
            <div className="h-full flex items-center justify-center text-muted-foreground text-xs gap-2">
              <RotateCw className="w-4 h-4 animate-spin text-primary" />
              Carregando logs do container...
            </div>
          ) : rendered.length === 0 ? (
            <div className="text-muted-foreground text-xs">
              {classified.length === 0 ? '(Nenhum log retornado)' : 'Nenhuma linha corresponde ao filtro.'}
            </div>
          ) : (
            <>
              {startLost && (
                <div className="text-warning text-xs mb-2">
                  O log começa bem depois da criação do container: o Docker já descartou o início (rotação do log).
                </div>
              )}
              {filtered.length > MAX_RENDERED && (
                <div className="text-warning text-xs mb-2">
                  Mostrando as últimas {MAX_RENDERED} de {filtered.length} linhas. Filtre para ver as anteriores.
                </div>
              )}
              {rendered.map((l, i) => {
                const isCurrent = current >= 0 && matches[current] === i;
                return (
                  <div key={i} data-row={i} className={`${levelTextClass(l.level)} ${isCurrent ? 'bg-primary/25' : ''}`}>
                    {query.trim()
                      ? splitHighlight(l.text, query).map((p, k) =>
                          p.match ? (
                            <mark key={k} className="bg-warning/40 text-inherit rounded-sm">
                              {p.text}
                            </mark>
                          ) : (
                            <React.Fragment key={k}>{p.text}</React.Fragment>
                          )
                        )
                      : l.text || ' '}
                  </div>
                );
              })}
            </>
          )}
        </div>
        {!stickToEnd && rendered.length > 0 && (
          <button
            type="button"
            onClick={() => setStickToEnd(true)}
            className="absolute bottom-4 right-6 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary text-primary-foreground text-xs font-semibold shadow-lg cursor-pointer"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            Ir ao fim
          </button>
        )}
      </div>

      <div className="px-4 py-1.5 border-t border-border/80 text-2xs text-muted-foreground flex gap-3 shrink-0">
        <span>
          {filtered.length} de {classified.length} linhas
        </span>
        {counts.none > 0 && <span>{counts.none} sem nível (sempre mostradas)</span>}
      </div>
      </>
      )}
    </Modal>
  );
};
