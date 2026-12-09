import { useCallback, useEffect, useMemo, useState } from 'react';
import { validateWtaAnswers, WTA_DEFAULT_ANSWERS, type LocalWtaAnswers, type LocalWtaInspectResult, type LocalWtaInstallResult, type LocalWtaProgress } from '../../../../shared/localWtaInstall';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';

export type LocalWtaBusy = 'idle' | 'downloading' | 'installing';

/**
 * Instalação do WTA dentro do Assistente do ambiente local: guarda as respostas que o instalador pede (a senha só em
 * memória, até instalar), confere portas e dispara a instalação automática ou abre o instalador.
 */
export function useLocalWtaInstall(active: boolean, onChanged: () => void) {
  const api = window.electronAPI;
  const [info, setInfo] = useState<LocalWtaInspectResult | null>(null);
  const [answers, setAnswers] = useState<LocalWtaAnswers>(WTA_DEFAULT_ANSWERS);
  const [aliases, setAliases] = useState<string[]>([]);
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

  useEffect(() => {
    if (active) void load();
  }, [active, load]);
  useEffect(() => (active ? api?.onLocalWtaProgress?.(setProgress) : undefined), [active, api]);

  const set = <K extends keyof LocalWtaAnswers>(key: K, value: LocalWtaAnswers[K]) => {
    setAnswers((a) => ({ ...a, [key]: value }));
    setResult(null);
  };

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
      message: `O Hub baixa o instalador oficial (cerca de 420 MB) e roda sem telas com as respostas que você informou. Ele copia o WTA para ${answers.installPath}, cria e liga os serviços do WinThor e do mensageiro e abre uma regra no firewall. A senha do banco vai só para o instalador e não fica guardada no Hub. Pode levar vários minutos.`,
      tone: 'warning'
    });
    if (!ok) return;
    setBusy('installing');
    setGuided(null);
    const res = await api.installLocalWta(answers);
    setResult(res);
    // A senha não é mais necessária, tenha dado certo ou não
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
    setGuided(await api.openLocalWtaInstaller());
    done();
  };

  // No painel web o canal responde "só no desktop": aí o assistente fica só com a conferência e o link de download
  return { available: Boolean(info?.success), info, answers, set, aliases, pickTnsnames, busyPorts, checkPorts, errors, result, guided, progress, busy, install, openInstaller, reload: load };
}

export type LocalWtaInstallState = ReturnType<typeof useLocalWtaInstall>;
