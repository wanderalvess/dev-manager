import { useCallback, useEffect, useRef, useState } from 'react';
import type { KarafBundleDetails, KarafBundleInfo } from '../../../../shared/types';
import { DEFAULT_DETAILS_TAB, type KarafDetailsTab } from '../../utils/karafDetailsModalUtils';

/** Carrega os detalhes do bundle alvo e controla a aba ativa (abre em 'diag' se houver diagnóstico). */
export function useKarafDetailsModal(target: KarafBundleInfo | null) {
  const [bundleDetails, setBundleDetails] = useState<KarafBundleDetails | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [detailsTab, setDetailsTab] = useState<KarafDetailsTab>(DEFAULT_DETAILS_TAB);
  // Fechar e abrir outro bundle no meio da leitura não pode mostrar os dados do anterior.
  const requestIdRef = useRef(0);

  const loadDetails = useCallback(async (bundleId: string) => {
    if (!window.electronAPI?.getKarafBundleDetails) return;
    const requestId = ++requestIdRef.current;
    setIsLoadingDetails(true);
    setLoadError(null);
    try {
      const details = await window.electronAPI.getKarafBundleDetails(bundleId);
      if (requestId !== requestIdRef.current) return;
      setBundleDetails(details);
      if (details?.diag) setDetailsTab('diag');
    } catch (err: any) {
      if (requestId === requestIdRef.current) setLoadError(err?.message || String(err));
    } finally {
      if (requestId === requestIdRef.current) setIsLoadingDetails(false);
    }
  }, []);

  useEffect(() => {
    requestIdRef.current += 1;
    setBundleDetails(null);
    setLoadError(null);
    setIsLoadingDetails(false);
    if (!target) return;
    setDetailsTab(DEFAULT_DETAILS_TAB);
    void loadDetails(target.id);
  }, [target, loadDetails]);

  return {
    bundleDetails,
    isLoadingDetails,
    loadError,
    retry: () => target && void loadDetails(target.id),
    detailsTab,
    setDetailsTab
  };
}
