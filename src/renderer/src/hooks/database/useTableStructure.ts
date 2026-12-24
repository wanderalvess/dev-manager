import { useEffect, useMemo, useRef, useState } from 'react';
import type { DatabaseConnectionConfig, TableColumnInfo, TableDetails } from '../../../../shared/types';
import { mergeColumns } from '../../utils/recordForm';

/**
 * Colunas de uma tabela. A lista vem primeiro (rápido); comentários, valores padrão e chaves chegam depois e só
 * completam a tela. `isComplete`: os detalhes já vieram, ou o banco não os deu.
 */
export function useTableStructure(connection: DatabaseConnectionConfig, table: string, known?: TableColumnInfo[]) {
  const [baseColumns, setBaseColumns] = useState<TableColumnInfo[]>(known ?? []);
  const [details, setDetails] = useState<TableDetails | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!known?.length);
  const [isComplete, setIsComplete] = useState(false);

  const latest = useRef({ connection, known });
  latest.current = { connection, known };
  useEffect(() => {
    let cancelled = false;
    const api = window.electronAPI;
    const { connection: conn, known: columns } = latest.current;
    if (!columns?.length && api?.getDbTableColumns) {
      api
        .getDbTableColumns(conn, table)
        .then((r) => {
          if (cancelled) return;
          if (r.error) setLoadError(r.error);
          else if (r.columns.length === 0) setLoadError(`Nenhuma coluna encontrada em ${table}.`);
          else setBaseColumns(r.columns);
        })
        .catch((err) => !cancelled && setLoadError(err?.message ?? 'Não foi possível ler as colunas da tabela.'))
        .finally(() => !cancelled && setIsLoading(false));
    }
    api
      ?.getDbTableDetails?.(conn, table)
      .then((d) => !cancelled && d.success && setDetails(d))
      .catch(() => undefined)
      .finally(() => !cancelled && setIsComplete(true));
    return () => {
      cancelled = true;
    };
  }, [table]);

  const columns = useMemo(() => mergeColumns(baseColumns, details), [baseColumns, details]);
  return { columns, isLoading, loadError, isComplete };
}
