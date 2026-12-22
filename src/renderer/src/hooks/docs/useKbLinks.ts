import { useCallback, useEffect, useState } from 'react';
import type { KbDivergenceReport, KbRelatedLinks } from '../../../../shared/knowledgeBaseTypes';
import { friendlyKbError } from '../../utils/knowledgeBaseView';

const errorText = (err: unknown): string => friendlyKbError(err instanceof Error ? err.message : String(err));

/** Vínculos código ↔ TDN: o que o servidor já comparou + o mapa local (`related-map.yml`) que o Hub edita. */
export function useKbLinks() {
  const [report, setReport] = useState<KbDivergenceReport | null>(null);
  const [map, setMap] = useState<KbRelatedLinks | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  /** `null` enquanto não se sabe; `false` = base desativada ou sem URL e chave. */
  const [isConnected, setIsConnected] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    const status = await window.electronAPI.kbStatus().catch(() => null);
    const connected = !status || (status.enabled && status.configured);
    setIsConnected(connected);
    if (!connected) {
      setIsLoading(false);
      return;
    }
    const [rep, links] = await Promise.allSettled([window.electronAPI.kbDivergences(undefined, 200), window.electronAPI.kbRelatedLinks()]);
    if (rep.status === 'fulfilled') {
      setReport(rep.value);
      setReportError(null);
    } else setReportError(errorText(rep.reason));
    if (links.status === 'fulfilled') {
      setMap(links.value);
      setMapError(null);
    } else setMapError(errorText(links.reason));
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Grava as páginas do TDN de um documento de código no mapa local (lista vazia desfaz o vínculo). */
  const setLinks = useCallback(async (code: string, tdnIds: string[]) => {
    setIsBusy(true);
    setNotice(null);
    try {
      setMap(await window.electronAPI.kbSetRelatedLinks(code, tdnIds));
      setMapError(null);
    } catch (err) {
      setNotice(errorText(err));
    } finally {
      setIsBusy(false);
    }
  }, []);

  /** Envia a pasta do prompt-hub ao servidor (o mapa vai junto) e recarrega as comparações. */
  const importNow = useCallback(async () => {
    setIsBusy(true);
    setNotice(null);
    try {
      const summary = await window.electronAPI.kbImport();
      setNotice(`Importado: ${summary.linked} documento(s) de código ligados ao TDN no servidor.`);
      await load();
    } catch (err) {
      setNotice(errorText(err));
    } finally {
      setIsBusy(false);
    }
  }, [load]);

  return { isConnected, report, map, isLoading, isBusy, reportError, mapError, notice, reload: load, setLinks, importNow };
}

export type KbLinksState = ReturnType<typeof useKbLinks>;
