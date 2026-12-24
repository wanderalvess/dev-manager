import { useEffect, useState } from 'react';
import type { CcwCatalogItem } from '../../../../shared/types';
import { filterCatalogItems } from '../../utils/ccwModalUtils';

/** Estado e ação da aba "Árvore CCW". O cookie da CCW só se edita nas Configurações; aqui só se sabe se ele existe. */
export function useCcwCatalog(active: boolean) {
  const [catalogItems, setCatalogItems] = useState<CcwCatalogItem[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(false);
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [catalogMessage, setCatalogMessage] = useState<string>('');
  const [loaded, setLoaded] = useState(false);
  /** Nulo enquanto não se sabe (ou se as Configurações não responderam): aí a consulta é quem diz. */
  const [hasCookie, setHasCookie] = useState<boolean | null>(null);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    window.electronAPI
      ?.getSettings?.()
      .then((s) => {
        if (!cancelled) setHasCookie(Boolean(s?.ccwAuthCookie || s?.hasCcwAuthCookie));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [active]);

  const handleLoadCatalog = async () => {
    if (!window.electronAPI?.getCcwCatalog) return;
    setIsLoadingCatalog(true);
    setCatalogMessage('');
    try {
      const res = await window.electronAPI.getCcwCatalog();
      if (res.success && res.items) {
        setCatalogItems(res.items);
        setLoaded(true);
      } else {
        setCatalogMessage(res.message || 'Não foi possível carregar a árvore de rotinas.');
      }
    } catch (err: any) {
      setCatalogMessage(err?.message || 'Erro ao consultar Central de Controle.');
    } finally {
      setIsLoadingCatalog(false);
    }
  };

  const filteredCatalog = filterCatalogItems(catalogItems, catalogSearch);

  return {
    catalogItems,
    isLoadingCatalog,
    catalogSearch,
    setCatalogSearch,
    catalogMessage,
    loaded,
    hasCookie,
    filteredCatalog,
    handleLoadCatalog
  };
}
