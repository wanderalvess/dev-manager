import React, { useCallback, useRef, useState } from 'react';
import type { AzureRoutineBuildsResult, AzureRoutineRelease, RoutineDownloadResult } from '../../../../shared/types';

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
      const res = await window.electronAPI.listAzureRoutineBuilds(routine, 30);
      if (seq !== searchSeq.current) return;
      setBuildsResult(res);
      if (!res.success) setErrorMsg(res.message || res.error || 'Falha ao consultar o Azure DevOps.');
      else if (!version.trim()) {
        const firstRelease = res.releases?.[0];
        if (firstRelease) selectRelease(firstRelease);
        else if (res.builds.length > 0) setVersion(res.builds[0].version);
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
    isLoadingBuilds,
    isInstalling,
    searchBuilds,
    install
  };
}
