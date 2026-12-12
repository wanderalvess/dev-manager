import { useState, useCallback } from 'react';
import type { DockerContainerInfo } from '../../../../shared/types';
import { useCopyToClipboard } from '../useCopyToClipboard';
import { buildLogFileName } from '../../utils/dockerSequenceUtils';
import { maskDiagnostic } from '../../../../shared/infrDiagnostic';

/** Modal de logs (abrir/atualizar/baixar/copiar). Também expõe o clipboard compartilhado da página. */
export function useContainerLogs() {
  const [selectedContainer, setSelectedContainer] = useState<DockerContainerInfo | null>(null);
  const [logs, setLogs] = useState<string>('');
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);
  const [logLines, setLogLines] = useState<number>(200);
  /** '' = sem janela; senão valor de `docker logs --since`. */
  const [logSince, setLogSince] = useState<string>('');
  const [logsTab, setLogsTab] = useState<'logs' | 'console'>('logs');
  const { copy: copyToClipboard, copiedKey: copyFeedback } = useCopyToClipboard();

  const handleOpenLogs = async (container: DockerContainerInfo, tab: 'logs' | 'console' = 'logs') => {
    setLogsTab(tab);
    setSelectedContainer(container);
    setIsLoadingLogs(true);
    try {
      if (window.electronAPI?.getDockerLogs) {
        const text = await window.electronAPI.getDockerLogs(container.id, logLines, logSince || undefined);
        setLogs(text || '(Nenhum log retornado)');
      }
    } catch (err: any) {
      setLogs(`Erro ao buscar logs: ${err.message || err}`);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const handleRefreshLogs = useCallback(
    async (showLoading = true) => {
      if (!selectedContainer || !window.electronAPI?.getDockerLogs) return;
      if (showLoading) setIsLoadingLogs(true);
      try {
        const text = await window.electronAPI.getDockerLogs(selectedContainer.id, logLines, logSince || undefined);
        setLogs(text || '(Nenhum log retornado)');
      } catch (err: any) {
        if (showLoading) setLogs(`Erro ao atualizar logs: ${err.message || err}`);
      } finally {
        if (showLoading) setIsLoadingLogs(false);
      }
    },
    [selectedContainer, logLines, logSince]
  );

  /** Baixa o texto dado (o log filtrado) ou o log inteiro. */
  const handleDownloadLogs = (text: string = logs) => {
    if (!selectedContainer || !text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = buildLogFileName(selectedContainer.names);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyLogs = (text: string = logs) => copyToClipboard(text, 'Logs copiados!');
  /** Para colar em chamado: passa pela máscara de senhas, tokens e conexões. */
  const handleCopyForSupport = (text: string = logs) => copyToClipboard(maskDiagnostic(text), 'Copiado (mascarado)!');

  return {
    selectedContainer,
    closeLogs: () => setSelectedContainer(null),
    logs,
    isLoadingLogs,
    logLines,
    setLogLines,
    logSince,
    setLogSince,
    logsTab,
    /** Abre o modal do container já na aba Console. */
    handleOpenConsole: (container: DockerContainerInfo) => handleOpenLogs(container, 'console'),
    copyToClipboard,
    copyFeedback,
    handleOpenLogs,
    handleRefreshLogs,
    handleDownloadLogs,
    handleCopyLogs,
    handleCopyForSupport
  };
}

export type ContainerLogsState = ReturnType<typeof useContainerLogs>;
