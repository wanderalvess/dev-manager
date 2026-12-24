import { useCopyToClipboard } from '../useCopyToClipboard';

export function useDocSettingsFolderActions() {
  const { copy, copiedKey } = useCopyToClipboard();

  const handleOpenFolderInExplorer = (path: string) => {
    if (window.electronAPI?.openDocFile) {
      window.electronAPI.openDocFile(path, 'folder');
    }
  };

  return { copiedFolderPath: copiedKey, handleCopyFolderPath: (path: string) => void copy(path, path), handleOpenFolderInExplorer };
}
