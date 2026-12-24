import { useState, useEffect, useCallback } from 'react';
import { KarafBundleInfo } from '../../../../shared/types';
import { KarafContainerStatus } from '../../utils/karafBundleUtils';
import { requestConfirm } from '../../components/ui/confirmService';
import { karafStopPlan } from '../../utils/karafStopPlan';
import { settingsPath } from '../../utils/settingsPath';

const BUNDLE_REFRESH_MS = 10000;
const STARTING_POLL_MS = 3000;
const STARTING_TIMEOUT_MS = 75000;

const errorText = (err: any): string => err?.message || String(err);

/**
 * Lista de bundles, status do container Karaf, polling de inicialização
 * e ações de ciclo de vida (subir/parar).
 *
 * São dois erros: o de conexão é da leitura da lista (some quando ela volta a responder); o de ação só some quando a
 * pessoa dispensa ou faz a próxima ação, senão a leitura automática o apagaria antes de ser lido.
 */
export function useKarafBundleData(isOpen: boolean) {
  const [bundles, setBundles] = useState<KarafBundleInfo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [karafStatus, setKarafStatus] = useState<KarafContainerStatus>('OFFLINE');
  const [isStoppingKaraf, setIsStoppingKaraf] = useState(false);

  const markOnline = useCallback((list: KarafBundleInfo[] | null | undefined) => {
    const next = list || [];
    setBundles(next);
    setKarafStatus('ONLINE');
    setConnectionError(null);
    return next;
  }, []);

  /** Lê a lista e a devolve; `null` quando o Karaf não respondeu. */
  const fetchBundles = useCallback(
    async (isSilent = false): Promise<KarafBundleInfo[] | null> => {
      if (!window.electronAPI) return null;
      if (!isSilent) setIsLoading(true);
      try {
        return markOnline(await window.electronAPI.listKarafBundles());
      } catch (err: any) {
        const isEmbedded = await window.electronAPI.isEmbeddedKarafRunning().catch(() => false);
        setKarafStatus((prev) => (isEmbedded || prev === 'STARTING' ? 'STARTING' : 'OFFLINE'));
        setConnectionError(`O Karaf não respondeu na porta SSH. ${errorText(err)}`);
        return null;
      } finally {
        if (!isSilent) setIsLoading(false);
      }
    },
    [markOnline]
  );

  // Enquanto inicia (por aqui ou por fora), tenta de novo até a lista responder ou o tempo acabar.
  useEffect(() => {
    if (!isOpen || karafStatus !== 'STARTING' || !window.electronAPI) return;
    let cancelled = false;
    const deadline = Date.now() + STARTING_TIMEOUT_MS;
    const poll = async () => {
      try {
        const list = await window.electronAPI.listKarafBundles();
        if (!cancelled) markOnline(list);
      } catch (err: any) {
        if (cancelled) return;
        if (Date.now() < deadline) {
          timer = setTimeout(poll, STARTING_POLL_MS);
          return;
        }
        setKarafStatus('OFFLINE');
        setConnectionError(`O Karaf não respondeu a tempo. Veja a saída no console do rodapé. ${errorText(err)}`);
      }
    };
    let timer = setTimeout(poll, STARTING_POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, karafStatus, markOnline]);

  useEffect(() => {
    if (isOpen) {
      setActionError(null);
      void fetchBundles();
    }
  }, [isOpen, fetchBundles]);

  // Mantém a lista em dia com o que acontece fora da tela (bundle:watch, deploy, comandos do console).
  useEffect(() => {
    if (!isOpen || karafStatus !== 'ONLINE') return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void fetchBundles(true);
    }, BUNDLE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [isOpen, karafStatus, fetchBundles]);

  const startKaraf = async (start: () => Promise<boolean>) => {
    setKarafStatus('STARTING');
    setConnectionError(null);
    setActionError(null);
    try {
      if (await start()) return;
      setActionError(`Não foi possível iniciar o Karaf. Confira o caminho em ${settingsPath('karaf')}.`);
    } catch (err: any) {
      setActionError(`Não foi possível iniciar o Karaf: ${errorText(err)}`);
    }
    setKarafStatus('OFFLINE');
  };

  const handleStartKaraf = () => startKaraf(() => window.electronAPI.startEmbeddedKaraf());
  const handleStartKarafInWindow = () => startKaraf(() => window.electronAPI.launchServerDebug());

  const handleStopKaraf = async () => {
    const confirmed = await requestConfirm({
      title: 'Parar o Karaf?',
      message: 'Todos os bundles e os serviços do WTA saem do ar até você iniciar o Karaf de novo.',
      confirmLabel: 'Parar Karaf',
      tone: 'warning'
    });
    if (!confirmed) return;
    setIsStoppingKaraf(true);
    setActionError(null);
    try {
      // Consultado agora: o Karaf do Hub pode ter subido por outra tela. Parado por aqui, não é preciso matar a porta
      // (com a de debug ocupada, ele sobe em outra, e a configurada é de outro processo).
      const isEmbedded = await window.electronAPI.isEmbeddedKarafRunning().catch(() => false);
      const stopped = isEmbedded && (await window.electronAPI.stopEmbeddedKaraf());
      if (!stopped) {
        const [settings, install] = await Promise.all([
          window.electronAPI.getSettings().catch(() => null),
          window.electronAPI.getKarafInstallInfo?.().catch(() => null)
        ]);
        const plan = karafStopPlan(settings, install?.success ? install.info : null);
        if (plan.kind === 'service') {
          setActionError(`Este Karaf é do serviço do Windows "${plan.serviceName}". Pare pelo services.msc: o Hub não encerra o serviço.`);
          return;
        }
        for (const port of plan.ports) await window.electronAPI.killPort(port).catch(() => false);
      }
      setBundles([]);
      setKarafStatus('OFFLINE');
      setConnectionError(null);
    } catch (err: any) {
      setActionError(`Não foi possível parar o Karaf: ${errorText(err)}`);
    } finally {
      setIsStoppingKaraf(false);
    }
  };

  return {
    bundles,
    isLoading,
    // Enquanto inicia, a falta de resposta é esperada: a tela já diz que está aguardando.
    connectionError: karafStatus === 'OFFLINE' ? connectionError : null,
    dismissConnectionError: () => setConnectionError(null),
    actionError,
    setActionError,
    karafStatus,
    isStartingKaraf: karafStatus === 'STARTING',
    isStoppingKaraf,
    fetchBundles,
    handleStartKaraf,
    handleStartKarafInWindow,
    handleStopKaraf
  };
}
