import { useCallback, useState } from 'react';
import { exportFileName, TEST_COMPLETE_EXPORT_FORMATS, type TestCompleteExportFormat } from '../../../../shared/testCompleteExport';
import type { TestCompleteRun } from '../../../../shared/testCompleteTypes';
import { showToast } from '../../components/ToastHost';
import { errorText } from '../../utils/issueRunView';
import { useExportFiles } from './useExportFiles';

export function useTestCompleteExport(runs: TestCompleteRun[], areaLevels: number, logsFolder: string) {
  const [formats, setFormats] = useState<TestCompleteExportFormat[]>(['html', 'markdown']);
  const [otherFolder, setOtherFolder] = useState('');
  const [useOther, setUseOther] = useState(false);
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

  const files = useExportFiles(directory, (overwrite) => window.electronAPI.testCompleteExport({ runs, areaLevels, formats, directory, overwrite }));

  return {
    ...files,
    formats,
    toggleFormat,
    otherFolder,
    useOther,
    setUseOther,
    chooseFolder,
    fileNames: formats.map((format) => exportFileName(runs, format))
  };
}
