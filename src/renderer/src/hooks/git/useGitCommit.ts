import { useRef, useState } from 'react';
import type { GitFileStatus, GitProjectInfo } from '../../../../shared/types';
import { ipcErrorText } from '../../utils/ipcErrorText';
import type { GitOutputControls } from './useGitOutput';

interface Params extends GitOutputControls {
  currentProject: GitProjectInfo | undefined;
  refreshAfterGitChange: (projectPath: string) => Promise<void>;
}

export function useGitCommit({ currentProject, setGitOutput, setGitOutputIsError, refreshAfterGitChange }: Params) {
  const [isCommitModalOpen, setIsCommitModalOpen] = useState<boolean>(false);
  /** Um rascunho por repositório: a mensagem escrita para um não pode aparecer em outro. */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [isCommitting, setIsCommitting] = useState<boolean>(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [commitFiles, setCommitFiles] = useState<GitFileStatus[]>([]);
  /** Sem a lista de arquivos não dá para saber o que entraria no commit. */
  const [commitFilesError, setCommitFilesError] = useState<string | null>(null);
  const [isLoadingCommitFiles, setIsLoadingCommitFiles] = useState<boolean>(false);
  const loadSeq = useRef(0);
  /** Repositório da janela de commit: o push de outro, ainda em andamento, não pode fechá-la nem mostrar erro nela. */
  const modalPath = useRef<string | null>(null);

  const currentPath = currentProject?.path;
  const commitMessage = (currentPath && drafts[currentPath]) || '';
  const setCommitMessage = (message: string) => {
    if (currentPath) setDrafts((prev) => ({ ...prev, [currentPath]: message }));
  };

  const openCommitModal = async () => {
    if (!currentProject) return;
    const mine = ++loadSeq.current;
    modalPath.current = currentProject.path;
    setCommitError(null);
    setCommitFilesError(null);
    setCommitFiles([]);
    setIsCommitModalOpen(true);
    setIsLoadingCommitFiles(true);
    try {
      const files = await window.electronAPI.getGitStatusDetails(currentProject.path);
      if (mine === loadSeq.current) setCommitFiles(files || []);
    } catch (err) {
      if (mine === loadSeq.current) setCommitFilesError(ipcErrorText(err));
    } finally {
      if (mine === loadSeq.current) setIsLoadingCommitFiles(false);
    }
  };

  const handleCommitAndPush = async () => {
    if (!currentProject || !commitMessage.trim() || isCommitting || isLoadingCommitFiles || commitFilesError) return;
    const { path, name } = currentProject;
    setIsCommitting(true);
    setCommitError(null);
    setGitOutputIsError(false);
    setGitOutput(`Executando commit & push no repositório ${name}...`);
    try {
      const res = await window.electronAPI.commitAndPush(path, commitMessage.trim());
      if (!res.success) {
        // Mantém o modal aberto com a mensagem digitada para o usuário corrigir e tentar de novo.
        if (modalPath.current === path) setCommitError(res.output);
        setGitOutputIsError(true);
        setGitOutput(res.output);
      } else {
        // Push com falha: o commit já existe localmente, então o modal fecha, mas o aviso fica em destaque.
        setGitOutputIsError(Boolean(res.pushFailed));
        setGitOutput(res.output);
        if (modalPath.current === path) setIsCommitModalOpen(false);
        setDrafts((prev) => ({ ...prev, [path]: '' }));
      }
      await refreshAfterGitChange(path);
    } catch (err) {
      const message = `Erro no commit/push: ${ipcErrorText(err)}`;
      if (modalPath.current === path) setCommitError(message);
      setGitOutputIsError(true);
      setGitOutput(message);
    } finally {
      setIsCommitting(false);
    }
  };

  return {
    isCommitModalOpen,
    setIsCommitModalOpen,
    commitMessage,
    setCommitMessage,
    isCommitting,
    commitError,
    commitFiles,
    commitFilesError,
    isLoadingCommitFiles,
    openCommitModal,
    handleCommitAndPush
  };
}
