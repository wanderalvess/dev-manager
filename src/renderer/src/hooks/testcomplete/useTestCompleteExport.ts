import { useCallback, useState } from 'react';
import { exportFileName, TEST_COMPLETE_EXPORT_FORMATS, type TestCompleteExportFormat } from '../../../../shared/testCompleteExport';
import type { TestCompleteRun } from '../../../../shared/testCompleteTypes';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';
import { copyText } from '../../utils/clipboard';
import { errorText } from '../../utils/issueRunView';

export function useTestCompleteExport(runs: TestCompleteRun[], areaLevels: number, logsFolder: string) {
  const [formats, setFormats] = useState<TestCompleteExportFormat[]>(['html', 'markdown']);
  const [otherFolder, setOtherFolder] = useState('');
  const [useOther, setUseOther] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedPaths, setSavedPaths] = useState<string[]>([]);
  const directory = useOther ? otherFolder : logsFolder;

  const toggleFormat = useCallback((format: TestCompleteExportFormat) => {
    setFormats((list) => TEST_COMPLETE_EXPORT_FORMATS.filter((item) => (item === format ? !list.includes(item) : list.includes(item))));
  }, []);

  const chooseFolder = useCallback(async () => {
    try {
      const folder = await window.electronAPI.testCompleteChooseExportFolder();
      if (!folder) return;
      setOtherFolder(folder);
      setUseOther(true);
    } catch (err) {
      showToast(errorText(err), 'error');
    }
  }, []);

  const save = useCallback(async () => {
    setSaving(true);
    try {
      const request = { runs, areaLevels, formats, directory };
      let result = await window.electronAPI.testCompleteExport({ ...request, overwrite: false });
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
        result = await window.electronAPI.testCompleteExport({ ...request, overwrite: true });
      }
      setSavedPaths(result.savedPaths);
    } catch (err) {
      showToast(errorText(err), 'error');
    } finally {
      setSaving(false);
    }
  }, [areaLevels, directory, formats, runs]);

  const act = useCallback(async (action: Promise<boolean>, failure: string) => {
    if (!(await action.catch(() => false))) showToast(failure, 'error');
  }, []);

  return {
    formats,
    toggleFormat,
    otherFolder,
    useOther,
    setUseOther,
    chooseFolder,
    saving,
    save,
    savedPaths,
    directory,
    fileNames: formats.map((format) => exportFileName(runs, format)),
    open: (filePath: string) => act(window.electronAPI.testCompleteOpenExport(filePath), 'Não foi possível abrir o arquivo. Ele pode ter sido movido ou apagado.'),
    showInFolder: (filePath: string) => act(window.electronAPI.testCompleteShowExport(filePath), 'Não foi possível abrir a pasta.'),
    copyPath: async (filePath: string) => {
      const copied = await copyText(filePath);
      showToast(copied ? 'Caminho copiado.' : 'Não foi possível copiar o caminho.', copied ? 'success' : 'error');
    }
  };
}
