import { useCallback, useRef, useState } from 'react';
import type { BackupFileInfo, BackupHistoryEntry } from '../../../../shared/types';
import { ipcErrorText } from '../../utils/ipcErrorText';

/** Arquivos existentes na pasta de destino e histórico persistido de backups da conexão. */
export function useBackupData() {
  const [backupFiles, setBackupFiles] = useState<BackupFileInfo[]>([]);
  const [isLoadingBackupFiles, setIsLoadingBackupFiles] = useState<boolean>(false);
  const [backupFilesError, setBackupFilesError] = useState<string | null>(null);
  const [backupHistory, setBackupHistory] = useState<BackupHistoryEntry[]>([]);
  const [isLoadingBackupHistory, setIsLoadingBackupHistory] = useState<boolean>(false);
  const [backupHistoryError, setBackupHistoryError] = useState<string | null>(null);
  // Só a resposta do pedido mais recente vale: trocando de conexão rápido, a da anterior pode chegar por último.
  const filesRequest = useRef(0);
  const historyRequest = useRef(0);

  // Carregar arquivos de backup já existentes na pasta de destino
  const refreshBackupFiles = useCallback(async (folder: string) => {
    const request = ++filesRequest.current;
    if (!folder || !window.electronAPI?.listDbBackups) {
      setBackupFiles([]);
      setBackupFilesError(null);
      setIsLoadingBackupFiles(false);
      return;
    }
    setIsLoadingBackupFiles(true);
    try {
      const files = await window.electronAPI.listDbBackups(folder);
      if (request !== filesRequest.current) return;
      setBackupFiles(files || []);
      setBackupFilesError(null);
    } catch (err) {
      if (request !== filesRequest.current) return;
      setBackupFiles([]);
      setBackupFilesError(ipcErrorText(err));
    } finally {
      if (request === filesRequest.current) setIsLoadingBackupFiles(false);
    }
  }, []);

  // Carregar histórico persistido de backups/restaurações da conexão ativa
  const refreshBackupHistory = useCallback(async (connectionId: string) => {
    const request = ++historyRequest.current;
    if (!window.electronAPI?.listDbBackupHistory) {
      setBackupHistory([]);
      return;
    }
    setIsLoadingBackupHistory(true);
    try {
      const history = await window.electronAPI.listDbBackupHistory(connectionId);
      if (request !== historyRequest.current) return;
      setBackupHistory(history || []);
      setBackupHistoryError(null);
    } catch (err) {
      if (request !== historyRequest.current) return;
      setBackupHistory([]);
      setBackupHistoryError(ipcErrorText(err));
    } finally {
      if (request === historyRequest.current) setIsLoadingBackupHistory(false);
    }
  }, []);

  /** Esvazia a lista e descarta respostas em andamento; `willReload` mantém o "carregando" até a nova busca começar. */
  const clearBackupFiles = useCallback((willReload = false) => {
    filesRequest.current++;
    setBackupFiles([]);
    setBackupFilesError(null);
    setIsLoadingBackupFiles(willReload);
  }, []);

  return {
    backupFiles,
    isLoadingBackupFiles,
    backupFilesError,
    backupHistory,
    isLoadingBackupHistory,
    backupHistoryError,
    refreshBackupFiles,
    refreshBackupHistory,
    clearBackupFiles
  };
}
