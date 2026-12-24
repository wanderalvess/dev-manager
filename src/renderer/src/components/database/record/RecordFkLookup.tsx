import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, Search, X } from 'lucide-react';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import type { RunLookup } from '../../../hooks/database/useRecordForm';
import { FK_LOOKUP_LIMIT, buildFkLookupSql, fkLookupColumns } from '../../../utils/fkLookup';

interface RecordFkLookupProps {
  table: string;
  column: string;
  connection: DatabaseConnectionConfig;
  /** Consulta na sessão do editor: enxerga o que foi cadastrado e ainda está sem commit. */
  runLookup: RunLookup;
  onPick: (value: string) => void;
  onClose: () => void;
}

const SEARCH_DELAY_MS = 350;

/** Lista de registros da tabela pai, para escolher um valor que a chave estrangeira aceita em vez de decorá-lo. */
export const RecordFkLookup: React.FC<RecordFkLookupProps> = ({ table, column, connection, runLookup, onPick, onClose }) => {
  const [term, setTerm] = useState('');
  const [lookupColumns, setLookupColumns] = useState<string[] | null>(null);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const deps = useRef({ connection, runLookup });
  deps.current = { connection, runLookup };

  useEffect(() => {
    let cancelled = false;
    const load = window.electronAPI?.getDbTableColumns?.(deps.current.connection, table) ?? Promise.resolve({ columns: [] });
    load
      .then((r) => !cancelled && setLookupColumns(fkLookupColumns(column, r.columns)))
      // Sem as descrições ainda dá para procurar pela própria chave
      .catch(() => !cancelled && setLookupColumns([column]));
    return () => {
      cancelled = true;
    };
  }, [table, column]);

  useEffect(() => {
    if (!lookupColumns) return undefined;
    let cancelled = false;
    setIsLoading(true);
    const timer = setTimeout(
      () => {
        const { connection: conn, runLookup: run } = deps.current;
        run(buildFkLookupSql(table, lookupColumns, term, conn.type), FK_LOOKUP_LIMIT, () => cancelled)
          .then((res) => {
            if (cancelled || !res) return;
            setRows(res.success ? res.rows : []);
            setError(res.success ? null : (res.error ?? 'Não foi possível consultar a tabela.'));
          })
          .catch((err) => !cancelled && setError(err?.message ?? 'Não foi possível consultar a tabela.'))
          .finally(() => !cancelled && setIsLoading(false));
      },
      term ? SEARCH_DELAY_MS : 0
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [lookupColumns, table, term]);

  return (
    <div className="mt-1.5 rounded-lg border border-border bg-background overflow-hidden">
      <div className="flex items-center gap-2 px-2.5 border-b border-border">
        <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <input
          autoFocus
          type="text"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder={`Procurar em ${table}...`}
          aria-label={`Procurar em ${table}`}
          className="flex-1 min-w-0 bg-transparent py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden"
        />
        {isLoading && <RotateCw className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />}
        <button type="button" onClick={onClose} aria-label="Fechar a busca" className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="max-h-44 overflow-y-auto py-1">
        {error ? (
          <p className="px-3 py-2 text-xs text-danger whitespace-pre-wrap select-text">{error}</p>
        ) : rows.length === 0 && !isLoading ? (
          <p className="px-3 py-2 text-xs text-muted-foreground">Nenhum registro encontrado em {table}.</p>
        ) : (
          rows.map((row, i) => {
            const [key, ...descriptions] = lookupColumns ?? [column];
            const value = String(row[key] ?? '');
            return (
              <button
                key={`${value}-${i}`}
                type="button"
                onClick={() => onPick(value)}
                className="w-full flex items-baseline gap-3 px-3 py-1 text-left text-xs hover:bg-muted focus:bg-muted focus:outline-hidden cursor-pointer"
              >
                <span className="font-mono font-semibold text-foreground shrink-0 max-w-[60%] truncate">{value}</span>
                <span className="text-muted-foreground truncate">
                  {descriptions.map((d) => row[d]).filter((v) => v !== null && v !== undefined && v !== '').join(' · ')}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
