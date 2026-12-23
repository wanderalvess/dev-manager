import { useState } from 'react';
import type { TestCompleteExportResult } from '../../../../shared/testCompleteExport';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';
import { copyText } from '../../utils/clipboard';
import { errorText } from '../../utils/issueRunView';

/** Grava, pergunta antes de substituir, e abre o que foi gravado. */
export function useExportFiles(directory: string, write: (overwrite: boolean) => Promise<TestCompleteExportResult>) {
  const [saving, setSaving] = useState(false);
  const [savedPaths, setSavedPaths] = useState<string[]>([]);

  const save = async () => {
    setSaving(true);
    try {
      let result = await write(false);
      if (result.existingNames.length > 0) {
        const many = result.existingNames.length > 1;
        const confirmed = await requestConfirm({
          title: many ? 'Substituir os arquivos?' : 'Substituir o arquivo?',
          message: `${many ? 'Estes arquivos já existem' : 'Este arquivo já existe'} na pasta:\n${result.existingNames.join('\n')}`,
          details: directory,
          confirmLabel: 'Substituir',
          tone: 'warning'
        });
        if (!confirmed) return;
        result = await write(true);
      }
      setSavedPaths(result.savedPaths);
    } catch (err) {
      showToast(errorText(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const act = async (action: Promise<boolean>, failure: string) => {
    if (!(await action.catch(() => false))) showToast(failure, 'error');
  };

  return {
    directory,
    saving,
    save,
    savedPaths,
    open: (filePath: string) => act(window.electronAPI.testCompleteOpenExport(filePath), 'Não foi possível abrir o arquivo. Ele pode ter sido movido ou apagado.'),
    showInFolder: (filePath: string) => act(window.electronAPI.testCompleteShowExport(filePath), 'Não foi possível abrir a pasta.'),
    copyPath: async (filePath: string) => {
      const copied = await copyText(filePath);
      showToast(copied ? 'Caminho copiado.' : 'Não foi possível copiar o caminho.', copied ? 'success' : 'error');
    }
  };
}

export type ExportFiles = ReturnType<typeof useExportFiles>;
