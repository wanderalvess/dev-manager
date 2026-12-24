import { useMemo, useState } from 'react';
import { GitProjectInfo, KarafBundleInfo } from '../../../../shared/types';
import { getMatchedProject } from '../../utils/karafBundleUtils';
import { batchActionLabel, finishedBatchIds, listBatchTargets, type KarafBatchAction } from '../../utils/karafBundleBatch';
import { countHiddenSelected, toggleSelectVisible } from '../../utils/containerListFilters';
import { requestConfirm } from '../../components/ui/confirmService';
import {
  buildKarafBundleExportFilename,
  buildKarafBundleExportPayload,
  downloadKarafBundleExport,
  KarafBundleExportFormat
} from '../../utils/karafBundleModalExport';

export type KarafRowAction = 'start' | 'stop' | 'restart' | 'refresh' | 'resolve';

const ROW_ACTION_LABEL: Record<KarafRowAction, string> = {
  start: 'iniciar',
  stop: 'parar',
  restart: 'reiniciar',
  refresh: 'atualizar as ligações de',
  resolve: 'resolver as dependências de'
};

interface UseKarafBundleActionsParams {
  bundles: KarafBundleInfo[];
  filteredBundles: KarafBundleInfo[];
  scopeFilter: string;
  projects: GitProjectInfo[];
  fetchBundles: (isSilent?: boolean) => Promise<KarafBundleInfo[] | null>;
  setActionError: (msg: string | null) => void;
}

/**
 * Seleção múltipla, ações em lote, ações por bundle, rebuild em 1 clique,
 * diagnóstico inline e exportação de inventário.
 */
export function useKarafBundleActions({
  bundles,
  filteredBundles,
  scopeFilter,
  projects,
  fetchBundles,
  setActionError
}: UseKarafBundleActionsParams) {
  const [actionLoading, setActionLoading] = useState<Record<string, string>>({});
  const [markedIds, setMarkedIds] = useState<Set<string>>(new Set());
  const [isBatchActionLoading, setIsBatchActionLoading] = useState(false);
  const [rebuildingBundleId, setRebuildingBundleId] = useState<string | null>(null);
  const [inlineDiagBundle, setInlineDiagBundle] = useState<{ id: string; name: string; diag: string } | null>(null);
  const [isLoadingInlineDiag, setIsLoadingInlineDiag] = useState(false);

  // Bundle que saiu do Karaf também sai da seleção, senão contaria como "oculto pelo filtro".
  const selectedBundles = useMemo(() => bundles.filter((b) => markedIds.has(b.id)), [bundles, markedIds]);
  const selectedBundleIds = useMemo(() => new Set(selectedBundles.map((b) => b.id)), [selectedBundles]);
  const hiddenSelectedCount = useMemo(
    () => countHiddenSelected(selectedBundleIds, filteredBundles),
    [selectedBundleIds, filteredBundles]
  );

  const handleToggleSelectBundle = (id: string) => {
    setMarkedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllVisible = () => setMarkedIds((prev) => toggleSelectVisible(prev, filteredBundles));

  const handleClearSelection = () => {
    setMarkedIds(new Set());
  };

  const confirmBatch = (action: KarafBatchAction): Promise<boolean> => {
    if (action !== 'uninstall' && action !== 'stop' && hiddenSelectedCount === 0) return Promise.resolve(true);
    const total = selectedBundles.length;
    const label = batchActionLabel(action);
    const consequence =
      action === 'uninstall'
        ? 'Eles saem do Karaf, e quem depende deles deixa de funcionar.'
        : action === 'stop'
        ? 'O que depende deles deixa de funcionar até você iniciar de novo.'
        : 'A ação vale também para os que o filtro esconde.';
    return requestConfirm({
      title: `${label.charAt(0).toUpperCase()}${label.slice(1)} ${total} ${total === 1 ? 'bundle' : 'bundles'}?`,
      message: consequence,
      details: listBatchTargets(selectedBundles, filteredBundles),
      confirmLabel: action === 'uninstall' ? 'Desinstalar' : action === 'stop' ? 'Parar' : 'Continuar',
      tone: action === 'uninstall' ? 'danger' : 'warning'
    });
  };

  const handleBatchAction = async (action: KarafBatchAction) => {
    if (selectedBundles.length === 0 || !window.electronAPI) return;
    const ids = selectedBundles.map((b) => b.id);
    if (!(await confirmBatch(action))) return;

    setIsBatchActionLoading(true);
    setActionError(null);
    let success = false;
    let failure = '';
    try {
      const res = await window.electronAPI.manageKarafBundlesBatch(action, ids);
      success = res.success;
      failure = res.output;
    } catch (err: any) {
      failure = err?.message || String(err);
    }
    if (!success) {
      const count = `${ids.length} ${ids.length === 1 ? 'bundle' : 'bundles'}`;
      setActionError(`Não foi possível ${batchActionLabel(action)} ${count}: ${failure || 'o Karaf não disse o motivo.'}`);
    }
    const finished = new Set(finishedBatchIds(action, ids, success, await fetchBundles(true)));
    setMarkedIds((prev) => new Set([...prev].filter((id) => !finished.has(id))));
    setIsBatchActionLoading(false);
  };

  // Recompilar Maven e atualizar bundle em 1 clique
  const handleOneClickRebuild = async (bundle: KarafBundleInfo) => {
    const proj = getMatchedProject(bundle, projects);
    if (!proj || !window.electronAPI) return;

    setRebuildingBundleId(bundle.id);
    setActionError(null);

    try {
      if (window.electronAPI.runMavenBuild) {
        const buildRes = await window.electronAPI.runMavenBuild(proj.path, true);
        if (buildRes.code !== 0) {
          setActionError(`O build Maven de "${proj.name}" falhou: ${buildRes.stderr || buildRes.stdout}`);
          return;
        }
      }
      if (window.electronAPI.reinstallKarafBundle) {
        const res = await window.electronAPI.reinstallKarafBundle({
          bundleId: bundle.id,
          projectPath: proj.path,
          rebuild: false
        });
        if (!res.success) {
          setActionError(`O build terminou, mas o bundle "${bundle.name}" não foi atualizado: ${res.output}`);
        }
      }
      await fetchBundles(true);
    } catch (err: any) {
      setActionError(`Não foi possível recompilar "${bundle.name}": ${err?.message || err}`);
    } finally {
      setRebuildingBundleId(null);
    }
  };

  // Diagnóstico rápido inline (bundle:diag)
  const handleOpenInlineDiag = async (bundle: KarafBundleInfo) => {
    if (!window.electronAPI?.getKarafBundleDetails) return;
    setIsLoadingInlineDiag(true);
    setInlineDiagBundle({ id: bundle.id, name: bundle.name, diag: '' });
    try {
      const details = await window.electronAPI.getKarafBundleDetails(bundle.id);
      setInlineDiagBundle({
        id: bundle.id,
        name: bundle.name,
        diag: details?.diag || 'O Karaf não apontou problema neste bundle.'
      });
    } catch (err: any) {
      setInlineDiagBundle({
        id: bundle.id,
        name: bundle.name,
        diag: `Não foi possível consultar o diagnóstico: ${err?.message || err}`
      });
    } finally {
      setIsLoadingInlineDiag(false);
    }
  };

  const handleExportBundles = (format: KarafBundleExportFormat) => {
    if (filteredBundles.length === 0) return;
    downloadKarafBundleExport(
      buildKarafBundleExportPayload(filteredBundles, format),
      buildKarafBundleExportFilename(scopeFilter, format)
    );
  };

  // Ações de uma linha (iniciar, parar, reiniciar, atualizar ligações, resolver)
  const handleBasicAction = async (action: KarafRowAction, bundleId: string) => {
    if (!window.electronAPI) return;
    const name = bundles.find((b) => b.id === bundleId)?.name || bundleId;
    if (action === 'stop') {
      const confirmed = await requestConfirm({
        title: 'Parar o bundle?',
        message: `"${name}" para, e o que depende dele deixa de funcionar até você iniciar de novo.`,
        confirmLabel: 'Parar',
        tone: 'warning'
      });
      if (!confirmed) return;
    }
    setActionError(null);
    setActionLoading((prev) => ({ ...prev, [bundleId]: action }));
    try {
      const res = await window.electronAPI.manageKarafBundle(action, bundleId);
      if (!res.success) {
        setActionError(`Não foi possível ${ROW_ACTION_LABEL[action]} "${name}": ${res.output}`);
      }
      await fetchBundles(true);
    } catch (err: any) {
      setActionError(`Não foi possível ${ROW_ACTION_LABEL[action]} "${name}": ${err?.message || err}`);
    } finally {
      setActionLoading((prev) => {
        const next = { ...prev };
        delete next[bundleId];
        return next;
      });
    }
  };

  return {
    actionLoading,
    selectedBundleIds,
    hiddenSelectedCount,
    isBatchActionLoading,
    rebuildingBundleId,
    inlineDiagBundle,
    setInlineDiagBundle,
    isLoadingInlineDiag,
    handleToggleSelectBundle,
    handleSelectAllVisible,
    handleClearSelection,
    handleBatchAction,
    handleOneClickRebuild,
    handleOpenInlineDiag,
    handleExportBundles,
    handleBasicAction
  };
}
