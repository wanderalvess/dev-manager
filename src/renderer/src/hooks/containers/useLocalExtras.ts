import { useCallback, useEffect, useState } from 'react';
import { localExtra, type LocalExtraId, type LocalExtraInstallResult, type LocalExtraProgress, type LocalExtrasStatusResult } from '../../../../shared/localExtras';
import { requestConfirm } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';

/** Complementos do ambiente local (SiTef, Servidor de Faturamento, PDVSync) no assistente: estado e instalação a partir de um arquivo. */
export function useLocalExtras(active: boolean) {
  const api = window.electronAPI;
  const [status, setStatus] = useState<LocalExtrasStatusResult | null>(null);
  const [results, setResults] = useState<Partial<Record<LocalExtraId, LocalExtraInstallResult>>>({});
  const [progress, setProgress] = useState<LocalExtraProgress | null>(null);
  const [busy, setBusy] = useState<LocalExtraId | null>(null);

  const load = useCallback(async () => {
    if (api?.getLocalExtrasStatus) setStatus(await api.getLocalExtrasStatus());
  }, [api]);

  useEffect(() => {
    if (active) void load();
  }, [active, load]);
  useEffect(() => (active ? api?.onLocalExtraProgress?.(setProgress) : undefined), [active, api]);

  const install = async (id: LocalExtraId) => {
    const extra = localExtra(id);
    if (!extra || !api?.installLocalExtra) return;
    const file = await api.selectFile?.({ filters: [{ name: extra.fileHint, extensions: extra.extensions }] });
    if (!file) return;
    const ok = await requestConfirm({ title: `Instalar ${extra.name}?`, message: `Arquivo: ${file}. O Hub ${extra.action}. É preciso estar como administrador.`, tone: 'warning' });
    if (!ok) return;
    setBusy(id);
    const res = await api.installLocalExtra(id, file);
    setResults((r) => ({ ...r, [id]: res }));
    if (res.success) showToast(`${extra.name}: instalação concluída.`);
    setBusy(null);
    setProgress(null);
    await load();
  };

  return { available: Boolean(status?.success), status, results, progress, busy, install, reload: load };
}

export type LocalExtrasState = ReturnType<typeof useLocalExtras>;
