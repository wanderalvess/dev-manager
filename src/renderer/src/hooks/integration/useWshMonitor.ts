import { useCallback, useEffect, useRef, useState } from 'react';
import { WSH_DEFAULT_LOOKBACK_HOURS, type WshItem, type WshRoute, type WshStatusFilter } from '../../../../shared/wshMonitorTypes';
import { showToast } from '../../components/ToastHost';
import { copyText } from '../../utils/clipboard';
import { wshItemMarkdown } from '../../utils/wshItemView';

/** Monitor do WSH: fluxos para o filtro, busca na PCINTEGRACAOCORE e o item aberto no detalhe. */
export function useWshMonitor(settingsVersion?: number) {
  const [routes, setRoutes] = useState<WshRoute[]>([]);
  const [routesError, setRoutesError] = useState<string | null>(null);
  const [missingConnection, setMissingConnection] = useState(false);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [items, setItems] = useState<WshItem[] | null>(null);
  /** Filtros da última busca: o texto de lista vazia fala deles, não do que foi mudado depois. */
  const [searched, setSearched] = useState<{ status: WshStatusFilter; text: string } | null>(null);
  const [limit, setLimit] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [routeId, setRouteId] = useState<number | undefined>(undefined);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<WshStatusFilter>('error');
  const [lookbackHours, setLookbackHours] = useState(WSH_DEFAULT_LOOKBACK_HOURS);
  const routesRequestRef = useRef(0);

  const loadRoutes = useCallback(async () => {
    const load = window.electronAPI?.integrationWshRoutes;
    if (!load) return;
    const request = ++routesRequestRef.current;
    setLoadingRoutes(true);
    let nextRoutes: WshRoute[] = [];
    let nextError: string | null = null;
    let missing = false;
    try {
      const response = await load();
      if (response.success) {
        nextRoutes = response.routes;
      } else {
        nextError = response.error;
        missing = !!response.missingConnection;
      }
    } catch (err) {
      nextError = (err as Error)?.message || 'Não foi possível listar os fluxos do WSH.';
    }
    if (request !== routesRequestRef.current) return;
    setRoutes(nextRoutes);
    setRoutesError(nextError);
    setMissingConnection(missing);
    setLoadingRoutes(false);
  }, []);

  useEffect(() => {
    void loadRoutes();
    return () => {
      routesRequestRef.current++;
    };
  }, [loadRoutes, settingsVersion]);

  const search = useCallback(
    async (override?: { status?: WshStatusFilter }) => {
      const run = window.electronAPI?.integrationWshSearch;
      if (!run) {
        setError('O monitor do WSH não está disponível neste ambiente.');
        return;
      }
      const searchStatus = override?.status ?? status;
      setLoading(true);
      setError(null);
      try {
        const response = await run({ routeId, text, status: searchStatus, lookbackHours });
        if (response.success) {
          setItems(response.items);
          setSearched({ status: searchStatus, text: text.trim() });
          setLimit(response.limit);
          // Mantém o item aberto se ele ainda está na lista; senão abre o primeiro
          setSelectedId((previous) => (response.items.some((item) => item.id === previous) ? previous : (response.items[0]?.id ?? null)));
        } else {
          setError(response.error);
        }
      } catch (err) {
        setError((err as Error)?.message || 'Não foi possível consultar o WSH.');
      } finally {
        setLoading(false);
      }
    },
    [routeId, text, status, lookbackHours]
  );

  const searchAllStatuses = useCallback(() => {
    setStatus('all');
    void search({ status: 'all' });
  }, [search]);

  const selected = items?.find((item) => item.id === selectedId) ?? null;

  const copySelected = useCallback(async () => {
    if (!selected) return;
    if (await copyText(wshItemMarkdown(selected))) showToast('Resumo copiado para colar no Jira.', 'success');
    else showToast('Não foi possível copiar o resumo.', 'error');
  }, [selected]);

  return {
    routes, routesError, missingConnection, loadingRoutes, reloadRoutes: loadRoutes,
    items, searched, limit, loading, error, selected,
    filters: { routeId, text, status, lookbackHours, setRouteId, setText, setStatus, setLookbackHours },
    search, searchAllStatuses, select: setSelectedId, copySelected
  };
}
