import React, { useMemo, useState } from 'react';
import { BookmarkPlus, Copy, ExternalLink, Play, Search, Trash2 } from 'lucide-react';
import type { DatabaseConnectionConfig } from '../../../../shared/types';
import type { ExecutionHistoryItem } from '../../utils/dbPageTypes';
import { filterHistory, groupHistoryByDay, ranOn } from '../../utils/historyEntries';

interface DatabaseHistoryPanelProps {
  history: ExecutionHistoryItem[];
  connection: DatabaseConnectionConfig;
  copyFeedback: string | null;
  onCopySql: (sql: string, key: string) => void;
  onClearHistory: () => void;
  /** Abre no editor sem apagar o que está escrito; `connectionId` abre na conexão em que o comando rodou. */
  onOpenSql: (sql: string, run: boolean, connectionId?: string) => void;
  onSaveSnippet: (sql: string) => void;
}

const BUTTON = 'inline-flex items-center gap-1 px-2 py-1 rounded-md border border-border bg-card hover:bg-accent text-foreground text-2xs font-semibold transition cursor-pointer whitespace-nowrap';
const CHECK = 'inline-flex items-center gap-1.5 text-2xs text-foreground cursor-pointer whitespace-nowrap';

/** Tudo o que foi executado, por dia, com busca. Reusar um comando nunca apaga o que está no editor. */
export const DatabaseHistoryPanel: React.FC<DatabaseHistoryPanelProps> = ({ history, connection, copyFeedback, onCopySql, onClearHistory, onOpenSql, onSaveSnippet }) => {
  const [search, setSearch] = useState('');
  const [onlyConnection, setOnlyConnection] = useState(true);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const { id, name } = connection;
  const found = useMemo(
    () => filterHistory(history, { search, connection: onlyConnection ? { id, name } : null, onlyErrors }),
    [history, search, onlyConnection, onlyErrors, id, name]
  );
  const groups = useMemo(() => groupHistoryByDay(found), [found]);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-3 py-2 border-b border-border flex flex-wrap items-center gap-x-4 gap-y-2 shrink-0">
        <label className="relative flex-1 min-w-52 max-w-md">
          <span className="sr-only">Buscar no histórico</span>
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar no comando ou no erro"
            className="w-full pl-8 pr-2 py-1.5 rounded-md border border-border bg-background text-xs text-foreground"
          />
        </label>
        <label className={CHECK}>
          <input type="checkbox" checked={onlyConnection} onChange={(e) => setOnlyConnection(e.target.checked)} className="accent-primary" /> Só de {name}
        </label>
        <label className={CHECK}>
          <input type="checkbox" checked={onlyErrors} onChange={(e) => setOnlyErrors(e.target.checked)} className="accent-primary" /> Só com erro
        </label>
        <span role="status" className="text-2xs text-muted-foreground">
          {found.length} de {history.length}
        </span>
        {history.length > 0 && (
          <button type="button" onClick={onClearHistory} className="ml-auto text-2xs text-danger hover:underline flex items-center gap-1 cursor-pointer">
            <Trash2 className="w-3 h-3" /> Limpar histórico
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-3 pb-3">
        {found.length === 0 && (
          <p className="text-center py-8 text-xs text-muted-foreground">
            {history.length === 0 ? 'Nenhum comando executado ainda. O que você executar aparece aqui.' : 'Nenhum comando com esses filtros.'}
          </p>
        )}
        {groups.map((group) => (
          <section key={group.label} aria-label={group.label}>
            <h3 className="sticky top-0 bg-background py-2 text-2xs font-semibold text-muted-foreground first-letter:uppercase">{group.label}</h3>
            <ul className="divide-y divide-border/60 border border-border/60 rounded-lg bg-card/60">
              {group.items.map((item) => {
                const isHere = ranOn(item, connection);
                return (
                  <li key={item.id} className="p-2.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                      <p className="flex flex-wrap items-center gap-x-2.5 text-2xs text-muted-foreground font-mono">
                        <span className="text-foreground">{item.timestamp}</span>
                        <span className={item.success ? 'text-success' : 'text-danger font-semibold'}>{item.success ? 'concluído' : 'erro'}</span>
                        <span>{item.timeMs.toLocaleString('pt-BR')} ms</span>
                        {item.statements && <span>{item.statements} comandos</span>}
                        {!isHere && <span className="text-warning font-semibold">{item.connectionName}</span>}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button type="button" className={BUTTON} onClick={() => onCopySql(item.sql, item.id)}>
                          <Copy className="w-3 h-3" /> {copyFeedback === item.id ? 'Copiado!' : 'Copiar'}
                        </button>
                        <button type="button" className={BUTTON} onClick={() => onOpenSql(item.sql, false)} title={`Abrir no editor, em ${name}, sem executar`}>
                          <ExternalLink className="w-3 h-3" /> Abrir
                        </button>
                        {isHere ? (
                          <button type="button" className={BUTTON} onClick={() => onOpenSql(item.sql, true)} title="Abrir e executar">
                            <Play className="w-3 h-3" /> Executar
                          </button>
                        ) : (
                          item.connectionId && (
                            <button type="button" className={BUTTON} onClick={() => onOpenSql(item.sql, false, item.connectionId)} title="Abrir na conexão em que o comando rodou, sem executar">
                              <ExternalLink className="w-3 h-3" /> Abrir em {item.connectionName}
                            </button>
                          )
                        )}
                        <button type="button" className={BUTTON} onClick={() => onSaveSnippet(item.sql)} title="Salvar em Minhas Consultas">
                          <BookmarkPlus className="w-3 h-3" /> Salvar
                        </button>
                      </div>
                    </div>
                    <pre className="text-2xs font-mono text-foreground bg-muted/40 p-2 rounded whitespace-pre-wrap wrap-break-word max-h-32 overflow-auto select-text">{item.sql}</pre>
                    {item.error && (
                      <div className="flex items-start justify-between gap-3">
                        <pre className="text-2xs text-danger font-mono whitespace-pre-wrap wrap-break-word select-text min-w-0">{item.error}</pre>
                        <button type="button" className={BUTTON} onClick={() => onCopySql(item.error!, `${item.id}-erro`)}>
                          {copyFeedback === `${item.id}-erro` ? 'Copiado!' : 'Copiar erro'}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
};
