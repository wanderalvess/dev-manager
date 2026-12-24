import { useEffect, useMemo, useRef, useState } from 'react';
import type { DatabaseConnectionConfig, TableDetails } from '../../../../shared/types';
import { buildSqlErrorHelp, tableToInspect } from '../../utils/sqlErrorHelp';

/**
 * Explicação de um erro do banco. Sai na hora com o que a mensagem traz e melhora quando o catálogo responde (qual é a
 * tabela pai, quais colunas formam a chave), porque essa consulta pode levar segundos num Oracle antigo.
 */
export function useSqlErrorHelp(error: string, sql: string, connection: DatabaseConnectionConfig | null) {
  const [found, setFound] = useState<{ key: string; details: TableDetails } | null>(null);
  const [isLooking, setIsLooking] = useState(false);
  const connectionRef = useRef(connection);
  connectionRef.current = connection;

  const dialect = connection?.type ?? 'oracle';
  const table = useMemo(() => tableToInspect(error, sql, dialect), [error, sql, dialect]);
  const key = table ? `${connection?.id}:${table}:${error}` : '';

  useEffect(() => {
    const conn = connectionRef.current;
    if (!key || !table || !conn || !window.electronAPI?.getDbTableDetails) return undefined;
    let cancelled = false;
    setIsLooking(true);
    window.electronAPI
      .getDbTableDetails(conn, table)
      .then((details) => !cancelled && details.success && setFound({ key, details }))
      .catch(() => undefined)
      .finally(() => !cancelled && setIsLooking(false));
    return () => {
      cancelled = true;
      setIsLooking(false);
    };
  }, [key, table]);

  const details = found?.key === key ? found.details : null;
  const help = useMemo(() => buildSqlErrorHelp({ error, sql, dialect, details }), [error, sql, dialect, details]);
  return { help, isLooking };
}
