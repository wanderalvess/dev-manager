import { useCallback, useEffect, useState } from 'react';
import { WINTHOR_DESKTOP_DIR, type LocalDesktopInspect, type LocalDesktopInstallResult, type LocalDesktopPlan, type LocalDesktopProgress } from '../../../../shared/localWinthorDesktop';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';

export type LocalDesktopBusy = 'idle' | 'reading' | 'installing';

/** Instalação do WinThor desktop no Assistente do ambiente local: escolhe o pacote, mostra o que muda e copia. */
export function useLocalDesktopInstall(active: boolean) {
  const api = window.electronAPI;
  const [info, setInfo] = useState<LocalDesktopInspect | null>(null);
  const [plan, setPlan] = useState<LocalDesktopPlan | null>(null);
  const [includeRoutines, setIncludeRoutines] = useState(false);
  const [progress, setProgress] = useState<LocalDesktopProgress | null>(null);
  const [result, setResult] = useState<LocalDesktopInstallResult | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState<LocalDesktopBusy>('idle');

  const reload = useCallback(async () => {
    const res = await api?.inspectLocalDesktop?.();
    if (res) setInfo(res);
  }, [api]);

  useEffect(() => {
    if (active) void reload();
  }, [active, reload]);
  useEffect(() => (active ? api?.onLocalDesktopProgress?.(setProgress) : undefined), [active, api]);

  const refreshPlan = async (routines: boolean) => setPlan((await api?.planLocalDesktop?.(routines)) ?? null);

  const pick = async (choose: () => Promise<LocalDesktopInspect> | undefined) => {
    setBusy('reading');
    setError(undefined);
    setResult(null);
    const res = await choose();
    if (res?.status) setInfo({ ...res, success: true });
    if (res && !res.success) setError(res.error);
    if (res?.source) await refreshPlan(includeRoutines);
    setBusy('idle');
  };

  const chooseRoutines = async (value: boolean) => {
    setIncludeRoutines(value);
    setBusy('reading');
    await refreshPlan(value);
    setBusy('idle');
  };

  const install = async () => {
    if (!api?.installLocalDesktop || !plan?.success) return;
    const replaced = plan.replace.length;
    const ok = await requestConfirm({
      title: `Copiar o WinThor para ${WINTHOR_DESKTOP_DIR}?`,
      message: `${plan.add} ${plan.add === 1 ? 'arquivo novo' : 'arquivos novos'}${replaced ? ` e ${replaced} ${replaced === 1 ? 'trocado' : 'trocados'}, com cópia .bak do atual` : ''}. Nada é apagado: rotinas e Spool que já existem ficam como estão. Feche o WinThor antes de continuar.`,
      tone: 'warning'
    });
    if (!ok) return;
    setBusy('installing');
    setResult(null);
    const res = await api.installLocalDesktop(includeRoutines);
    setResult(res);
    setProgress(null);
    if (res.success) showToast('WinThor copiado.');
    await reload();
    await refreshPlan(includeRoutines);
    setBusy('idle');
  };

  const setActivated = async (value: boolean) => {
    await api?.saveSettings?.({ winthorDesktopActivatedAt: value ? new Date().toISOString() : '' });
    await reload();
  };

  const openMenu = async () => {
    const res = await api?.openLocalDesktopMenu?.();
    if (res && !res.success) setError(`O Windows não abriu o menu do WinThor: ${res.error}`);
  };

  return {
    available: Boolean(info?.success), info, plan, includeRoutines, chooseRoutines, progress, result, error, busy, reload, install, setActivated, openMenu,
    pickSource: (kind: 'zip' | 'folder') => pick(() => api?.pickLocalDesktopSource?.(kind)),
    pickIni: () => pick(() => api?.pickLocalDesktopIni?.()),
    cancel: () => void api?.cancelLocalDesktop?.()
  };
}

export type LocalDesktopInstallState = ReturnType<typeof useLocalDesktopInstall>;
