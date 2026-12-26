import { useCallback, useEffect, useMemo, useState } from 'react';
import { answersFromConnection, savedWtaAnswers, validateWtaAnswers, WTA_DEFAULT_ANSWERS, type LocalWtaAnswers, type WtaOracleConnection, type LocalWtaInspectResult, type LocalWtaInstallResult, type LocalWtaProgress } from '../../../../shared/localWtaInstall';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';

export type LocalWtaBusy = 'idle' | 'downloading' | 'installing';

/**
 * Instalação do WTA dentro do Assistente do ambiente local: guarda as respostas que o instalador pede (lembradas nas
 * Configurações; a senha vem de uma conexão de banco salva ou é digitada na hora), confere portas e dispara a instalação automática ou abre o instalador.
 */
export function useLocalWtaInstall(active: boolean, onChanged: () => void) {
  const api = window.electronAPI;
  const [info, setInfo] = useState<LocalWtaInspectResult | null>(null);
  const [answers, setAnswers] = useState<LocalWtaAnswers>(WTA_DEFAULT_ANSWERS);
  const [aliases, setAliases] = useState<string[]>([]);
  const [connections, setConnections] = useState<WtaOracleConnection[]>([]);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [busyPorts, setBusyPorts] = useState<number[]>([]);
  const [result, setResult] = useState<LocalWtaInstallResult | null>(null);
  const [guided, setGuided] = useState<LocalWtaInstallResult | null>(null);
  const [progress, setProgress] = useState<LocalWtaProgress | null>(null);
  const [busy, setBusy] = useState<LocalWtaBusy>('idle');

  const loadAliases = useCallback(
    async (file: string) => {
      const parsed = file ? await api?.parseTnsNames?.(file) : undefined;
      setAliases(parsed?.success ? parsed.entries.map((e) => e.alias) : []);
    },
    [api]
  );

  const load = useCallback(async () => {
    if (!api?.inspectLocalWta) return;
    const res = await api.inspectLocalWta();
    setInfo(res);
    if (res.tnsnamesPath) {
      setAnswers((a) => (a.tnsnamesPath ? a : { ...a, tnsnamesPath: res.tnsnamesPath ?? '' }));
      void loadAliases(res.tnsnamesPath);
    }
  }, [api, loadAliases]);

  // Uma vez por abertura: respostas lembradas e conexões Oracle das Configurações (a senha não vem para a tela)
  useEffect(() => {
    if (!active || settingsLoaded || !api?.getSettings) return;
    void api.getSettings().then((settings) => {
      setSettingsLoaded(true);
      setConnections((settings.databaseConnections ?? []).filter((c) => c.type === 'oracle' && !c.ssh?.enabled));
      const saved = settings.localWtaInstall;
      if (!saved) return;
      setAnswers((a) => ({ ...a, ...saved, dbPassword: '' }));
      if (saved.tnsnamesPath) void loadAliases(saved.tnsnamesPath);
    });
  }, [active, api, loadAliases, settingsLoaded]);

  useEffect(() => {
    if (active) void load();
  }, [active, load]);
  useEffect(() => (active ? api?.onLocalWtaProgress?.(setProgress) : undefined), [active, api]);

  const set = <K extends keyof LocalWtaAnswers>(key: K, value: LocalWtaAnswers[K]) => {
    // Trocar o usuário desfaz o vínculo com a conexão salva: a senha guardada é de outro usuário
    setAnswers((a) => ({ ...a, [key]: value, ...(key === 'dbUser' ? { connectionId: undefined } : {}) }));
    setResult(null);
  };

  const pickConnection = (id: string) => {
    const conn = connections.find((c) => c.id === id);
    setAnswers((a) => (conn ? answersFromConnection(a, conn) : { ...a, connectionId: undefined }));
    setResult(null);
  };
  const remember = () => void api?.saveSettings?.({ localWtaInstall: savedWtaAnswers(answers) });

  const pickTnsnames = async () => {
    const file = await api?.selectFile?.({ filters: [{ name: 'tnsnames.ora', extensions: ['ora'] }] });
    if (!file) return;
    set('tnsnamesPath', file);
    void loadAliases(file);
  };

  const checkPorts = async () => {
    const res = await api?.checkLocalWtaPorts?.(answers);
    setBusyPorts(res?.success ? res.busy : []);
    return res?.success ? res.busy : [];
  };

  const errors = useMemo(() => validateWtaAnswers(answers), [answers]);

  const done = () => {
    setBusy('idle');
    setProgress(null);
  };

  const install = async () => {
    if (!api?.installLocalWta || errors.length) return;
    const taken = await checkPorts();
    if (taken.length) return;
    const ok = await requestConfirm({
      title: 'Instalar o WTA neste Windows?',
      message: `O Hub baixa o instalador oficial (cerca de 420 MB) e roda sem telas com as respostas que você informou. Ele copia o WTA para ${answers.installPath}, cria e liga os serviços do WinThor e do mensageiro e abre uma regra no firewall. A senha do banco vai para o instalador num arquivo temporário, apagado ao fim. Pode levar vários minutos.`,
      tone: 'warning'
    });
    if (!ok) return;
    setBusy('installing');
    setGuided(null);
    remember();
    const res = await api.installLocalWta(answers);
    setResult(res);
    // A senha digitada não é mais necessária, tenha dado certo ou não
    setAnswers((a) => ({ ...a, dbPassword: '' }));
    if (res.success) showToast('WTA instalado.');
    done();
    await load();
    onChanged();
  };

  const openInstaller = async () => {
    if (!api?.openLocalWtaInstaller) return;
    setBusy('downloading');
    setResult(null);
    remember();
    setGuided(await api.openLocalWtaInstaller());
    done();
  };

  // No painel web o canal responde "só no desktop": aí o assistente fica só com a conferência e o link de download
  return { available: Boolean(info?.success), info, answers, set, aliases, connections, pickConnection, pickTnsnames, busyPorts, checkPorts, errors, result, guided, progress, busy, install, openInstaller, reload: load };
}

export type LocalWtaInstallState = ReturnType<typeof useLocalWtaInstall>;
