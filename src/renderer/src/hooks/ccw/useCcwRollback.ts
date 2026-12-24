import { useCallback, useRef, useState } from 'react';
import type { RoutineBackupEntry } from '../../../../shared/types';
import { requestConfirm } from '../../components/ui/confirmService';
import { getBackupPath, getPathBaseName, getRestoredVersionSuffix } from '../../utils/ccwModalUtils';
import { ipcErrorText } from '../../utils/ipcErrorText';

interface UseCcwRollbackParams {
  initialRoutineName: string;
  onSuccess: () => void;
  setErrorMsg: (m: string | null) => void;
}

/** Estado e ações do Histórico: as cópias .bak de uma rotina. */
export function useCcwRollback({ initialRoutineName, onSuccess, setErrorMsg }: UseCcwRollbackParams) {
  const [rollbackRoutine, setRoutineText] = useState<string>(initialRoutineName || '');
  const [backups, setBackups] = useState<RoutineBackupEntry[]>([]);
  /** Texto da última busca que terminou bem: só sobre ele se afirma que não há cópia. */
  const [searchedFor, setSearchedFor] = useState<string | null>(null);
  const [isLoadingBackups, setIsLoadingBackups] = useState<boolean>(false);
  const [restoringBackupPath, setRestoringBackupPath] = useState<string | null>(null);
  const [deletingBackupPath, setDeletingBackupPath] = useState<string | null>(null);
  const [rollbackSuccessMsg, setRollbackSuccessMsg] = useState<string | null>(null);
  const seq = useRef(0);

  /** Outro texto: as cópias na tela eram da busca anterior. */
  const setRollbackRoutine = (text: string) => {
    seq.current++;
    setRoutineText(text);
    setBackups([]);
    setSearchedFor(null);
    setIsLoadingBackups(false);
  };

  // keepSuccessMsg: depois de restaurar, a lista é recarregada sem apagar o aviso de sucesso
  const fetchBackups = useCallback(async (routineNameOrCode: string, keepSuccessMsg = false) => {
    const term = routineNameOrCode.trim();
    if (!term || !window.electronAPI?.listRoutineBackups) return;
    const mine = ++seq.current;
    setIsLoadingBackups(true);
    setErrorMsg(null);
    if (!keepSuccessMsg) setRollbackSuccessMsg(null);
    try {
      const items = await window.electronAPI.listRoutineBackups(term);
      if (mine !== seq.current) return;
      setBackups(items || []);
      setSearchedFor(term);
    } catch (err: any) {
      if (mine !== seq.current) return;
      // Falha na consulta não é "nenhum backup": mostra o motivo
      setBackups([]);
      setSearchedFor(null);
      setErrorMsg(`Não foi possível listar as cópias: ${ipcErrorText(err)}.`);
    } finally {
      if (mine === seq.current) setIsLoadingBackups(false);
    }
  }, [setErrorMsg]);

  const handleRestoreBackup = async (entry: RoutineBackupEntry) => {
    const backupPath = getBackupPath(entry);
    const targetPath = entry.targetRoutinePath;
    if (!window.electronAPI?.restoreRoutineBackup || !backupPath || !targetPath) return;

    const version = entry.version?.fileVersion ? `a versão ${entry.version.fileVersion}` : `a cópia de ${entry.dateFormatted}`;
    const confirmed = await requestConfirm({
      title: `Restaurar ${getPathBaseName(targetPath)}?`,
      message: `O arquivo em uso é trocado por ${version}. Uma cópia do atual é guardada antes.`,
      details: targetPath,
      confirmLabel: 'Restaurar',
      tone: 'warning'
    });
    if (!confirmed) return;

    setRestoringBackupPath(backupPath);
    setRollbackSuccessMsg(null);
    setErrorMsg(null);
    try {
      const res = await window.electronAPI.restoreRoutineBackup(backupPath, targetPath);
      if (res.success) {
        setRollbackSuccessMsg(`Versão restaurada${getRestoredVersionSuffix(res.restoredVersion)}. A anterior ficou guardada nesta lista.`);
        onSuccess();
        await fetchBackups(rollbackRoutine, true);
      } else {
        setErrorMsg(res.message || 'Falha ao restaurar versão do backup.');
      }
    } catch (err: any) {
      setErrorMsg(`Não foi possível restaurar a cópia: ${ipcErrorText(err)}`);
    } finally {
      setRestoringBackupPath(null);
    }
  };

  const handleDeleteBackup = async (entry: RoutineBackupEntry) => {
    const backupPath = getBackupPath(entry);
    if (!window.electronAPI?.deleteRoutineBackup || !backupPath) return;

    const confirmed = await requestConfirm({
      title: `Excluir a cópia ${entry.fileName}?`,
      message: 'O arquivo é apagado do disco e não dá mais para voltar a esta versão por ele. A rotina em uso não muda.',
      confirmLabel: 'Excluir',
      tone: 'danger'
    });
    if (!confirmed) return;

    setDeletingBackupPath(backupPath);
    setErrorMsg(null);
    try {
      const res = await window.electronAPI.deleteRoutineBackup(backupPath);
      if (res.success) {
        await fetchBackups(rollbackRoutine);
      } else {
        setErrorMsg(res.message || res.error || 'Falha ao excluir backup.');
      }
    } catch (err: any) {
      setErrorMsg(`Não foi possível excluir a cópia: ${ipcErrorText(err)}`);
    } finally {
      setDeletingBackupPath(null);
    }
  };

  return {
    rollbackRoutine,
    setRollbackRoutine,
    backups,
    searchedFor,
    isLoadingBackups,
    restoringBackupPath,
    deletingBackupPath,
    rollbackSuccessMsg,
    fetchBackups,
    handleRestoreBackup,
    handleDeleteBackup
  };
}
