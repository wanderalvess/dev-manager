import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  errorLogReport,
  groupErrors,
  sortErrorLog,
  traceErrorEntries,
  wshErrorEntries,
  type ErrorLogEntry
} from '../../../../shared/integrationErrorLog';
import { formatTraceTime } from '../../utils/integrationTraceView';
import { showToast } from '../../components/ToastHost';
import { copyText } from '../../utils/clipboard';

export const ERROR_LOG_PERIODS = [
  { hours: 24, label: 'Últimas 24 h' },
  { hours: 72, label: 'Últimos 3 dias' },
  { hours: 24 * 7, label: 'Últimos 7 dias' },
  { hours: 24 * 30, label: 'Últimos 30 dias' }
] as const;

const WSH_LIMIT = 200;

/** Log de erros da integração: itens recusados no WSH e lotes que pararam no rastreio, no período escolhido. */
export function useErrorLog(settingsVersion?: number) {
  const [hours, setHours] = useState<number>(ERROR_LOG_PERIODS[0].hours);
  const [entries, setEntries] = useState<ErrorLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // Trocando o período rápido, a resposta do anterior pode chegar por último: só o pedido mais recente vale.
  const loadId = useRef(0);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setLoading(true);
    const notes: string[] = [];
    try {
      const wsh = await window.electronAPI?.integrationWshSearch?.({ status: 'error', lookbackHours: hours, limit: WSH_LIMIT });
      if (id !== loadId.current) return;
      if (wsh?.success) {
        setEntries((current) => current.filter((entry) => entry.source !== 'wsh').concat(wshErrorEntries(wsh.items)));
      } else {
        notes.push(wsh?.error ?? 'Não foi possível ler os erros do WSH.');
        setEntries((current) => current.filter((entry) => entry.source !== 'wsh'));
      }
      const traces = (await window.electronAPI?.integrationListTraces?.()) ?? [];
      if (id !== loadId.current) return;
      const since = Date.now() - hours * 3_600_000;
      setEntries((current) =>
        current
          .filter((entry) => entry.source !== 'trace')
          .concat(traceErrorEntries(traces.filter((trace) => trace.startedAt >= since)))
      );
    } catch (err) {
      notes.push((err as Error)?.message || 'Não foi possível carregar o log de erros.');
    } finally {
      if (id === loadId.current) {
        setNotice(notes.length > 0 ? notes.join(' ') : null);
        setLoading(false);
      }
    }
  }, [hours]);

  useEffect(() => {
    void load();
  }, [load, settingsVersion]);

  const sorted = useMemo(() => sortErrorLog(entries), [entries]);
  const groups = useMemo(() => groupErrors(entries), [entries]);

  const copyReport = useCallback(async () => {
    if (await copyText(errorLogReport(sorted, formatTraceTime))) showToast('Erros copiados.', 'success');
    else showToast('Não foi possível copiar os erros.', 'error');
  }, [sorted]);

  return { hours, setHours, entries: sorted, groups, loading, notice, reload: load, copyReport };
}
