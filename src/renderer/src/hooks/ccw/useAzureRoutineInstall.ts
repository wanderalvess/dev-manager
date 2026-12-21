import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { JiraVersionMention, AzureRoutineBuildsResult, AzureRoutineRelease, RoutineDownloadResult } from '../../../../shared/types';
import { useJiraIssueSearch } from './useJiraIssueSearch';
import {
  availableBranchFilters,
  filterByBranch,
  latestPerBranch,
  type AzureBranchConfig,
  type AzureBranchFilterKey
} from '../../../../shared/azureBranchFilter';

// Teto da API de builds do Azure; o filtro de branch roda depois, então pedir mais evita que build de dev esconda as de master
const AZURE_LIST_LIMIT = 50;

const latestReleases = (list: AzureRoutineRelease[]) => latestPerBranch(list, (r) => r.branch, (r) => r.createdOn);

interface UseAzureRoutineInstallParams {
  onSuccess: () => void;
  setResult: (r: RoutineDownloadResult | null) => void;
  setErrorMsg: (m: string | null) => void;
}

/** Estado e ações da aba "Azure": lista as versões liberadas da rotina e instala a escolhida. */
export function useAzureRoutineInstall({ onSuccess, setResult, setErrorMsg }: UseAzureRoutineInstallParams) {
  const [routineInput, setRoutineInput] = useState('');
  const [version, setVersion] = useState('');
  // Build de origem da release escolhida; digitar a versão à mão (ou escolher uma build) a descarta
  const [buildId, setBuildId] = useState<number | undefined>(undefined);
  const [backupExisting, setBackupExisting] = useState(true);
  const [buildsResult, setBuildsResult] = useState<AzureRoutineBuildsResult | null>(null);
  const [isLoadingBuilds, setIsLoadingBuilds] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  // Número da busca em andamento: trocar a rotina invalida a resposta que ainda não chegou
  const searchSeq = useRef(0);
  // Branches que interessam (Configurações → Azure) e o botão de filtro escolhido
  const [branchConfig, setBranchConfig] = useState<AzureBranchConfig>({});
  const [branchKey, setBranchKey] = useState<AzureBranchFilterKey>('all');

  useEffect(() => {
    window.electronAPI
      ?.getSettings?.()
      .then((s) =>
        setBranchConfig({
          supportBranch: s?.azureSupportBranch,
          releaseBranch: s?.azureReleaseBranch,
          releaseStart: s?.azureReleaseStart,
          releaseEnd: s?.azureReleaseEnd
        })
      )
      .catch(() => undefined);
  }, []);

  const branchView = useMemo(() => {
    const allReleases = buildsResult?.releases ?? [];
    const allBuilds = buildsResult?.builds ?? [];
    // Uma release por branch (a mais recente): as anteriores só atrapalham a escolha; a versão antiga ainda pode ser digitada
    const releasesInBranches = filterByBranch(allReleases, (r) => r.branch, branchKey, branchConfig);
    const releases = latestReleases(releasesInBranches);
    const builds = filterByBranch(allBuilds, (b) => b.sourceBranch, branchKey, branchConfig);
    return {
      releases,
      builds,
      // O contador é de branches escondidas pelo filtro; as releases antigas da mesma branch não entram
      hiddenCount: allReleases.length - releasesInBranches.length + (allBuilds.length - builds.length),
      filters: availableBranchFilters(branchConfig)
    };
  }, [buildsResult, branchKey, branchConfig]);

  // Identidade estável: o modal usa esta função nas dependências de um useEffect
  const changeRoutine = useCallback((value: string) => {
    setRoutineInput(value);
    // A lista, o destino e a versão valem só para a rotina buscada; resposta atrasada de outra rotina é descartada
    searchSeq.current += 1;
    setIsLoadingBuilds(false);
    setBuildsResult(null);
    setVersion('');
    setBuildId(undefined);
  }, []);

  const changeVersion = (value: string) => {
    setVersion(value);
    setBuildId(undefined);
  };

  const issueSearch = useJiraIssueSearch();

  /** Versão citada na issue: se ela diz a rotina, preenche também o código; senão vale o que já está digitado. */
  const pickIssueVersion = (m: JiraVersionMention) => {
    if (m.routine) changeRoutine(m.routine);
    setVersion(m.version);
    setBuildId(undefined);
  };

  const selectRelease = (release: AzureRoutineRelease) => {
    setVersion(release.version);
    setBuildId(release.buildId);
  };

  const searchBuilds = async () => {
    const routine = routineInput.trim();
    if (!routine) return;
    const seq = ++searchSeq.current;
    setIsLoadingBuilds(true);
    setErrorMsg(null);
    setResult(null);
    setBuildsResult(null);
    try {
      const res = await window.electronAPI.listAzureRoutineBuilds(routine, AZURE_LIST_LIMIT);
      if (seq !== searchSeq.current) return;
      setBuildsResult(res);
      if (!res.success) setErrorMsg(res.message || res.error || 'Falha ao consultar o Azure DevOps.');
      else if (!version.trim()) {
        // A sugestão inicial respeita o filtro de branch: não adianta sugerir uma versão que a lista esconde
        const firstRelease = latestReleases(filterByBranch(res.releases ?? [], (r) => r.branch, branchKey, branchConfig))[0];
        const firstBuild = filterByBranch(res.builds, (b) => b.sourceBranch, branchKey, branchConfig)[0];
        if (firstRelease) selectRelease(firstRelease);
        else if (firstBuild) setVersion(firstBuild.version);
      }
    } catch (err: any) {
      if (seq === searchSeq.current) setErrorMsg(err?.message || 'Erro inesperado ao consultar o Azure DevOps.');
    } finally {
      if (seq === searchSeq.current) setIsLoadingBuilds(false);
    }
  };

  const install = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineInput.trim() || !version.trim()) return;
    setIsInstalling(true);
    setErrorMsg(null);
    setResult(null);
    try {
      const res = await window.electronAPI.installAzureRoutine({
        routineCodeOrName: routineInput.trim(),
        version: version.trim(),
        backupExisting,
        buildId
      });
      if (res.success) {
        setResult(res);
        onSuccess();
      } else {
        setErrorMsg(res.message || res.error || 'Falha ao instalar a rotina do Azure.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro inesperado ao instalar a rotina do Azure.');
    } finally {
      setIsInstalling(false);
    }
  };

  return {
    routineInput,
    setRoutineInput: changeRoutine,
    version,
    setVersion: changeVersion,
    selectRelease,
    backupExisting,
    setBackupExisting,
    buildsResult,
    issueSearch,
    pickIssueVersion,
    branchKey,
    setBranchKey,
    branchView,
    isLoadingBuilds,
    isInstalling,
    searchBuilds,
    install
  };
}
