import { useCallback, useEffect, useState } from 'react';
import type { LocalWshApplyResult, LocalWshInspectResult, LocalWshInstallerResult, LocalWshPrepareResult } from '../../../../shared/localWshUpdate';
import { isValidWshVersion, type WshInstallerListResult, type WshUpdateProgress } from '../../../../shared/wshUpdate';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';
import { useLocalWshInstall } from './useLocalWshInstall';

export type LocalWshBusy = 'idle' | 'preparing' | 'applying' | 'rollingBack' | 'downloading';

/**
 * WSH instalado no Windows, dentro do Assistente do ambiente local: versão em uso, versões publicadas, baixar e
 * conferir, trocar o jar (com o serviço parado e backup) e voltar ao anterior. Sem WSH instalado, baixa e abre o
 * instalador para a primeira instalação.
 */
export function useLocalWshUpdate(active: boolean, onChanged: () => void) {
  const api = window.electronAPI;
  const [info, setInfo] = useState<LocalWshInspectResult | null>(null);
  const [installers, setInstallers] = useState<WshInstallerListResult | null>(null);
  const [version, setVersionState] = useState('');
  const [localFile, setLocalFile] = useState('');
  const [prepared, setPrepared] = useState<LocalWshPrepareResult | null>(null);
  const [result, setResult] = useState<LocalWshApplyResult | null>(null);
  const [installer, setInstaller] = useState<LocalWshInstallerResult | null>(null);
  const [progress, setProgress] = useState<WshUpdateProgress | null>(null);
  const [busy, setBusy] = useState<LocalWshBusy>('idle');

  const load = useCallback(async () => {
    if (!api?.inspectLocalWsh) return;
    setInfo(await api.inspectLocalWsh());
  }, [api]);

  useEffect(() => {
    if (!active) return;
    void load();
    void api?.listWshInstallers?.().then(setInstallers);
  }, [active, api, load]);

  useEffect(() => (active ? api?.onWshUpdateProgress?.(setProgress) : undefined), [active, api]);

  const reset = () => {
    setPrepared(null);
    setResult(null);
    setInstaller(null);
  };
  const setVersion = (value: string) => {
    setVersionState(value);
    setLocalFile('');
    reset();
  };
  const pickFile = async () => {
    const file = await api?.selectFile?.({ filters: [{ name: 'Instalador ou jar do WSH', extensions: ['exe', 'jar'] }] });
    if (!file) return;
    setLocalFile(file);
    setVersionState('');
    reset();
  };

  const finish = async () => {
    setBusy('idle');
    setProgress(null);
    await load();
    onChanged();
  };

  const prepare = async () => {
    if (!api?.prepareLocalWsh || (!localFile && !isValidWshVersion(version))) return;
    setBusy('preparing');
    setResult(null);
    setPrepared(await api.prepareLocalWsh(localFile ? { localFile } : { version: version.trim() }));
    setBusy('idle');
    setProgress(null);
  };

  const apply = async () => {
    if (!api?.applyLocalWsh || !prepared?.success || !prepared.version) return;
    const current = info?.version ? ` (${info.version})` : '';
    const ok = await requestConfirm({
      title: `Atualizar o WSH para a ${prepared.version}?`,
      message: `O Hub para o serviço do WSH, guarda o jar atual${current} ao lado para você poder voltar, grava o novo e liga o serviço de novo. As integrações ficam paradas durante a troca.${prepared.verdict === 'older' ? ' Atenção: esta versão é mais antiga que a instalada.' : ''}`,
      tone: prepared.verdict === 'older' ? 'danger' : 'warning'
    });
    if (!ok) return;
    setBusy('applying');
    const res = await api.applyLocalWsh(prepared.version);
    setResult(res);
    if (res.success && res.started) showToast(`WSH ${prepared.version} no ar.`);
    // Trocado: o jar preparado já é o instalado, não há mais o que aplicar
    if (res.success) setPrepared(null);
    await finish();
  };

  const rollback = async (backup?: string) => {
    if (!api?.rollbackLocalWsh) return;
    const ok = await requestConfirm({ title: 'Voltar ao jar anterior?', message: `O Hub para o serviço do WSH, restaura ${backup ?? 'o backup mais recente'} e liga o serviço de novo.`, tone: 'warning' });
    if (!ok) return;
    setBusy('rollingBack');
    const res = await api.rollbackLocalWsh(backup);
    setResult(res);
    await finish();
  };

  const openInstaller = async () => {
    if (!api?.openLocalWshInstaller || !isValidWshVersion(version)) return;
    setBusy('downloading');
    setInstaller(await api.openLocalWshInstaller(version.trim()));
    setBusy('idle');
    setProgress(null);
  };

  const auto = useLocalWshInstall(active && Boolean(info?.success) && !info?.jarPath, version, async () => {
    await load();
    onChanged();
  });

  // No painel web o canal existe mas responde "só no desktop": aí o assistente mostra o passo a passo manual
  return { available: Boolean(info?.success), info, installers, version, setVersion, localFile, pickFile, prepared, result, installer, progress, busy, prepare, apply, rollback, openInstaller, auto, reload: load };
}

export type LocalWshUpdateState = ReturnType<typeof useLocalWshUpdate>;
