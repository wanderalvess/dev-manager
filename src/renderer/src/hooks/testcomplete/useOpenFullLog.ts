import { useState } from 'react';
import { showToast } from '../../components/ToastHost';
import { errorText } from '../../utils/issueRunView';

/** Abre no navegador o log original de uma execução; localizar as partes de um log grande leva alguns segundos. */
export function useOpenFullLog() {
  const [openingPath, setOpeningPath] = useState<string | null>(null);
  const open = async (filePath: string) => {
    setOpeningPath(filePath);
    try {
      await window.electronAPI.testCompleteOpenLog(filePath);
    } catch (err) {
      showToast(errorText(err), 'error');
    } finally {
      setOpeningPath(null);
    }
  };
  return { openingPath, open };
}
