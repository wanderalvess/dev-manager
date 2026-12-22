import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { JiraIssueVersionsResult, JiraVersionMention, RoutineDownloadResult, RoutineItem } from '../../../../shared/types';
import type { IssueRun, IssueRunVersion } from '../../../../shared/issueRun';
import type { AzureInstallProgress } from '../../../../shared/azureInstallProgress';
import { mergeProgress } from '../../utils/issueRunInstallProgress';
import {
  differsFromSaved,
  findInstalledRoutine,
  findSavedMention,
  mentionKey,
  parseRoutineInput,
  parseVersionInput,
  toRunVersion,
  type InstallPhase
} from '../../utils/issueRunVersion';

/** Estado e ações da etapa Versão: versões citadas pela issue, escolha, instalação (mesmo caminho do Azure nas Rotinas) e gravação no fluxo. */
export function useIssueRunVersion(run: IssueRun, onRunChange: (run: IssueRun) => void, settingsVersion?: number) {
  const [result, setResult] = useState<JiraIssueVersionsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [manualVersion, setManualVersion] = useState('');
  const [routineInput, setRoutineInput] = useState('');
  const [phase, setPhase] = useState<InstallPhase>('idle');
  const [installResult, setInstallResult] = useState<RoutineDownloadResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [progress, setProgress] = useState<AzureInstallProgress | null>(null);
  // Resposta de uma busca antiga (outra issue) não pode sobrescrever a atual
  const seq = useRef(0);

  const mentions = useMemo(() => result?.versions ?? [], [result]);
  const others = useMemo(() => result?.otherVersions ?? [], [result]);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    try {
      const res = await window.electronAPI.searchJiraIssueVersions(run.issueKey);
      if (mine !== seq.current) return;
      setResult(res);
      const saved = run.version;
      const match = saved ? findSavedMention([...res.versions, ...(res.otherVersions ?? [])], run.version) : undefined;
      if (match) setPickedKey(mentionKey(match));
    } catch (err: any) {
      if (mine === seq.current) {
        setResult({ success: false, configured: true, related: [], versions: [], message: err?.message || 'Erro inesperado ao consultar o Jira.' });
      }
    } finally {
      if (mine === seq.current) setLoading(false);
    }
    // Só recarrega ao trocar de issue ou salvar as Configurações (ciclos das branches): o fluxo muda a cada gravação e não deve refazer a busca
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.issueKey, settingsVersion]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadRoutines = useCallback(() => {
    window.electronAPI
      ?.listRoutines?.()
      .then((list) => setRoutines(Array.isArray(list) ? list : []))
      .catch(() => setRoutines([]));
  }, []);

  useEffect(loadRoutines, [loadRoutines]);

  // Progresso real do download/instalação só enquanto roda; sem a ponte (ex.: versão antiga), a barra fica indeterminada
  useEffect(() => {
    if (phase !== 'running') return;
    setProgress(null);
    const unsubscribe = window.electronAPI?.onAzureInstallProgress?.((p) => setProgress((prev) => mergeProgress(prev, p)));
    return () => unsubscribe?.();
  }, [phase]);

  const picked: JiraVersionMention | undefined = useMemo(() => [...mentions, ...others].find((m) => mentionKey(m) === pickedKey), [mentions, others, pickedKey]);
  const manualParsed = parseVersionInput(manualVersion);
  const targetVersion = manualVersion.trim() ? manualParsed : picked?.version ?? null;
  // A rotina da citação; sem ela (a issue não diz), o QA informa: nunca adivinhar
  const routineFromIssue = manualVersion.trim() ? undefined : picked?.routine;
  const routineCode = routineFromIssue ?? parseRoutineInput(routineInput) ?? undefined;
  const needsRoutine = targetVersion !== null && !routineFromIssue;
  const installedRoutine = routineCode ? findInstalledRoutine(routines, routineCode) : undefined;

  const pick = (m: JiraVersionMention) => {
    setPickedKey(mentionKey(m));
    setManualVersion('');
    setError(null);
    if (phase !== 'running') setPhase('idle');
    setInstallResult(null);
  };

  const changeManual = (value: string) => {
    setManualVersion(value);
    if (value.trim()) setPickedKey(null);
    setError(null);
    setInstallResult(null);
    if (phase !== 'running') setPhase('idle');
  };

  /** O que será gravado: a citação escolhida (com branch e origem) ou a versão digitada. */
  const buildVersion = (installedAt?: string, skipped?: boolean): IssueRunVersion | null => {
    if (!targetVersion) return null;
    if (!manualVersion.trim() && picked) return toRunVersion(picked, routineCode, installedAt, skipped);
    const manual: IssueRunVersion = { version: targetVersion };
    if (routineCode) manual.routine = routineCode;
    if (installedAt) manual.installedAt = installedAt;
    if (skipped) manual.skipped = true;
    return manual;
  };

  const save = async (version: IssueRunVersion) => {
    const updated = await window.electronAPI.issueRunUpdate(run.id, { version });
    onRunChange(updated);
  };

  /** Instala a rotina testada; devolve se deu certo (as outras marcadas só vêm depois dela). */
  const install = async (): Promise<boolean> => {
    if (!targetVersion || !routineCode || phase === 'running') return false;
    setPhase('running');
    setError(null);
    setInstallResult(null);
    try {
      const res = await window.electronAPI.installAzureRoutine({ routineCodeOrName: routineCode, version: targetVersion, backupExisting: true });
      setInstallResult(res);
      if (!res.success) {
        setPhase('error');
        setError(res.message || res.error || 'Falha ao instalar a rotina do Azure.');
        return false;
      }
      const version = buildVersion(new Date().toISOString());
      if (version) await save(version);
      setPhase('done');
      loadRoutines();
      return true;
    } catch (err: any) {
      setPhase('error');
      setError(err?.message || 'Erro inesperado ao instalar a rotina.');
      return false;
    }
  };

  /** Grava a versão como já instalada; devolve se gravou (a tela então segue para os casos). */
  const skip = async (): Promise<boolean> => {
    const version = buildVersion(undefined, true);
    if (!version || saving) return false;
    setSaving(true);
    setError(null);
    try {
      await save(version);
      return true;
    } catch (err: any) {
      setError(err?.message || 'Não foi possível gravar a versão no fluxo.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    result,
    mentions,
    others,
    loading,
    reload: load,
    picked,
    pickedKey,
    pick,
    manualVersion,
    changeManual,
    manualInvalid: manualVersion.trim() !== '' && manualParsed === null,
    routineInput,
    setRoutineInput,
    routineCode,
    needsRoutine,
    targetVersion,
    unsavedChoice: differsFromSaved(run.version, targetVersion, routineCode),
    installedRoutine,
    routines,
    loadRoutines,
    phase,
    progress,
    installResult,
    error,
    saving,
    install,
    skip
  };
}
