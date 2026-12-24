import { useRef, useState } from 'react';
import type { Routine801CatalogResponse } from '../../../../shared/types';
import { resolveRoutine801Address, routine801UrlToSave, type Routine801Address } from '../../utils/routine801Address';
import { buildCatalogFailureMessage, getCatalogFailureDetail } from '../../utils/routine801ModalUtils';

const EMPTY_CATALOG: Routine801CatalogResponse = { repositorios: [], funcionalidades: [] };

/**
 * Catálogos da 801 e o endereço do WTA. `activeUrl` é o que a lista mostra e onde a instalação vai; o que se digita no
 * painel fica em `draftUrl` e só vira `activeUrl` ao salvar.
 */
export const useRoutine801Catalog = (fixedUrl?: string) => {
  const [updatesCatalog, setUpdatesCatalog] = useState<Routine801CatalogResponse>(EMPTY_CATALOG);
  const [installsCatalog, setInstallsCatalog] = useState<Routine801CatalogResponse>(EMPTY_CATALOG);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  /** O WTA devolveu ao menos um dos catálogos na última consulta. */
  const [hasData, setHasData] = useState(false);
  /** Catálogos que o WTA não devolveu na última consulta: a lista vazia deles não quer dizer "nada" */
  const [missing, setMissing] = useState({ updates: false, available: false });

  const [address, setAddress] = useState<Routine801Address>(() => resolveRoutine801Address({ wtaUrl: fixedUrl }));
  const [draftUrl, setDraftUrl] = useState<string | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{ url: string; ok: boolean; message: string } | null>(null);
  /** Endereço da última consulta; nulo até a primeira. */
  const queriedUrl = useRef<string | null>(null);
  const addressSeq = useRef(0);
  const catalogSeq = useRef(0);

  const fetchCatalogs = async (targetUrl: string) => {
    const mine = ++catalogSeq.current;
    // A lista de um WTA não pode ficar na tela enquanto o destino já é outro
    if (queriedUrl.current !== targetUrl) {
      setUpdatesCatalog(EMPTY_CATALOG);
      setInstallsCatalog(EMPTY_CATALOG);
      setHasData(false);
    }
    queriedUrl.current = targetUrl;
    setIsLoading(true);
    setErrorBanner(null);
    const [updates, installs] = await Promise.allSettled([
      window.electronAPI.routine801GetUpdates(targetUrl),
      window.electronAPI.routine801GetInstallations(targetUrl)
    ]);
    if (mine !== catalogSeq.current) return;

    const updatesFailed = updates.status === 'rejected';
    const installsFailed = installs.status === 'rejected';
    setUpdatesCatalog(updates.status === 'fulfilled' ? updates.value : EMPTY_CATALOG);
    setInstallsCatalog(installs.status === 'fulfilled' ? installs.value : EMPTY_CATALOG);
    setMissing({ updates: updatesFailed, available: installsFailed });
    setHasData(!updatesFailed || !installsFailed);
    if (updatesFailed || installsFailed) {
      const detail = getCatalogFailureDetail(updates, installs);
      if (updatesFailed && installsFailed) setErrorBanner(buildCatalogFailureMessage(targetUrl, detail));
      // Só um dos catálogos falhou: a lista dele vazia não quer dizer "nada a atualizar"
      else if (updatesFailed) setErrorBanner(`O WTA não devolveu as atualizações: ${detail}`);
      else setErrorBanner(`O WTA não devolveu os serviços disponíveis para instalar: ${detail}`);
    }
    setIsLoading(false);
  };

  /** Relê o endereço nas Configurações e consulta o WTA se ele mudou (ou sempre, com `force`). */
  const syncAddress = async (force = false) => {
    if (!window.electronAPI?.routine801GetUpdates) return;
    const mine = ++addressSeq.current;
    let next = address;
    if (!fixedUrl) {
      try {
        next = resolveRoutine801Address(await window.electronAPI.getSettings());
      } catch (err) {
        if (mine === addressSeq.current) setErrorBanner(`Não consegui ler o endereço do WTA nas Configurações: ${(err as Error)?.message || 'erro desconhecido'}. Clique em Reconsultar.`);
        return;
      }
      if (mine !== addressSeq.current) return;
      setAddress(next);
    }
    if (force || queriedUrl.current !== next.url) await fetchCatalogs(next.url);
  };

  const closeConfig = () => {
    setDraftUrl(null);
    setTestResult(null);
  };

  const testDraft = async () => {
    if (draftUrl === null) return;
    const url = draftUrl.trim() || address.defaultUrl;
    setIsTestingConnection(true);
    setTestResult(null);
    try {
      const res = await window.electronAPI.routine801CheckServer(url);
      setTestResult({ url, ok: res.ok, message: res.message });
    } catch (err) {
      setTestResult({ url, ok: false, message: (err as Error)?.message || 'Falha no teste de conexão.' });
    } finally {
      setIsTestingConnection(false);
    }
  };

  /** Vazio volta ao WTA das Configurações. */
  const saveAddress = async (typed: string) => {
    try {
      await window.electronAPI.saveSettings({ routine801Url: routine801UrlToSave(typed, address.defaultUrl) });
    } catch (err) {
      setErrorBanner(`Não foi possível salvar o endereço: ${(err as Error)?.message || 'erro desconhecido'}`);
      return;
    }
    closeConfig();
    await syncAddress();
  };

  return {
    updatesCatalog,
    installsCatalog,
    isLoading,
    errorBanner,
    setErrorBanner,
    hasData,
    missing,
    address,
    activeUrl: address.url,
    draftUrl,
    setDraftUrl,
    openConfig: () => setDraftUrl(address.url),
    closeConfig,
    isTestingConnection,
    /** Só vale para o endereço que está no campo agora. */
    testResult: testResult && testResult.url === (draftUrl?.trim() || address.defaultUrl) ? testResult : null,
    testDraft,
    saveAddress,
    syncAddress
  };
};
