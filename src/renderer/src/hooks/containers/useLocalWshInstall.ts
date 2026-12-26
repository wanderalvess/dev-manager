import { useEffect, useMemo, useState } from 'react';
import { savedWshAnswers, validateWshAnswers, wshAnswersFromConnection, wshAnswersFromWtaDb, WSH_DEFAULT_ANSWERS, type LocalWshAnswers, type LocalWshAutoInstallResult } from '../../../../shared/localWshInstall';
import type { WtaOracleConnection } from '../../../../shared/localWtaInstall';
import { isValidWshVersion } from '../../../../shared/wshUpdate';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';

/**
 * Primeira instalação do WSH sem telas, no Assistente do ambiente local: respostas que o instalador pede (lembradas
 * nas Configurações; a senha vem de uma conexão de banco salva ou é digitada na hora) e o disparo da instalação.
 */
export function useLocalWshInstall(active: boolean, version: string, onChanged: () => void | Promise<void>) {
  const api = window.electronAPI;
  const [answers, setAnswers] = useState<Omit<LocalWshAnswers, 'version'>>(WSH_DEFAULT_ANSWERS);
  const [connections, setConnections] = useState<WtaOracleConnection[]>([]);
  const [isAdmin, setIsAdmin] = useState<boolean | undefined>(undefined);
  const [result, setResult] = useState<LocalWshAutoInstallResult | null>(null);
  const [installing, setInstalling] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!active || loaded || !api?.getSettings) return;
    // O banco do WTA instalado é a melhor sugestão para o WSH (o 1521 padrão erra em Oracle de Docker/WSL), mas só vale
    // enquanto a pessoa não tem respostas guardadas de uma instalação anterior.
    const settingsDone = api.getSettings().then((settings) => {
      setLoaded(true);
      setConnections((settings.databaseConnections ?? []).filter((c) => c.type === 'oracle' && !c.ssh?.enabled));
      if (settings.localWshInstall) setAnswers((a) => ({ ...a, ...settings.localWshInstall, dbPassword: '' }));
      // Respostas guardadas só valem como "a pessoa já escolheu o banco" se saíram do padrão: o formulário grava antes de
      // instalar, e uma tentativa recusada com o 1521 padrão não pode impedir a sugestão do banco do WTA depois.
      const saved = settings.localWshInstall;
      return Boolean(saved) && (saved?.dbHost !== WSH_DEFAULT_ANSWERS.dbHost || saved?.dbPort !== WSH_DEFAULT_ANSWERS.dbPort);
    });
    void Promise.all([settingsDone, api.checkLocalWshInstall?.()]).then(([customDb, res]) => {
      setIsAdmin(res?.success ? res.isAdmin : undefined);
      const wtaDb = res?.success ? res.wtaDb : undefined;
      if (wtaDb && !customDb) setAnswers((a) => wshAnswersFromWtaDb({ ...a, version: '' }, wtaDb));
    });
  }, [active, api, loaded]);

  const full = useMemo<LocalWshAnswers>(() => ({ ...answers, version: version.trim() }), [answers, version]);
  const errors = useMemo(() => (isValidWshVersion(full.version) ? validateWshAnswers(full) : ['Escolha a versão do WSH.']), [full]);

  const set = <K extends keyof typeof answers>(key: K, value: (typeof answers)[K]) => {
    // Trocar o usuário desfaz o vínculo com a conexão salva: a senha guardada é de outro usuário
    setAnswers((a) => ({ ...a, [key]: value, ...(key === 'dbUser' ? { connectionId: undefined } : {}) }));
    setResult(null);
  };
  const pickConnection = (id: string) => {
    const conn = connections.find((c) => c.id === id);
    setAnswers((a) => (conn ? wshAnswersFromConnection({ ...a, version: '' }, conn) : { ...a, connectionId: undefined }));
    setResult(null);
  };

  const install = async () => {
    if (!api?.installLocalWsh || errors.length) return;
    const ok = await requestConfirm({
      title: `Instalar o WSH ${full.version} neste Windows?`,
      message: `O Hub baixa o instalador oficial e roda sem telas, na opção de instalação completa, com as respostas que você informou. Ele confere a conexão do banco, copia o WSH para ${full.installPath} e cria e liga o serviço winthor-integracao-core. A senha do banco vai para o instalador já transformada (não em claro), num arquivo temporário apagado ao fim. O WTA precisa estar funcionando.`,
      tone: 'warning'
    });
    if (!ok) return;
    setInstalling(true);
    void api.saveSettings?.({ localWshInstall: savedWshAnswers(full) });
    const res = await api.installLocalWsh(full);
    setResult(res);
    setAnswers((a) => ({ ...a, dbPassword: '' }));
    if (res.success) showToast(`WSH ${full.version} instalado.`);
    setInstalling(false);
    await onChanged();
  };

  return { answers, set, connections, pickConnection, isAdmin, errors, result, installing, install };
}

export type LocalWshInstallState = ReturnType<typeof useLocalWshInstall>;
