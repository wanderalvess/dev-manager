import React, { useState } from 'react';
import { FolderOpen } from 'lucide-react';
import { useRecordingPreferences } from '../../hooks/recording/useRecordingPreferences';
import { recordingFolderProblem, updateRecordingPreferences } from '../../utils/recordingPreferences';

const link = 'text-primary hover:underline cursor-pointer rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';

/** Pasta onde os vídeos são salvos: mostra a atual e permite trocar, voltar à padrão e abrir. */
export const RecordingFolderField: React.FC = () => {
  const { folder } = useRecordingPreferences();
  const [problem, setProblem] = useState<string | null>(null);

  const choose = async () => {
    const picked = await window.electronAPI.selectDirectory(folder || undefined);
    if (!picked) return;
    const issue = recordingFolderProblem(picked);
    setProblem(issue);
    if (!issue) updateRecordingPreferences({ folder: picked });
  };
  const open = async () => {
    const opened = await window.electronAPI.recordingOpenFolder(folder || undefined).catch(() => false);
    setProblem(opened ? null : 'Não consegui abrir a pasta. Ela ainda existe?');
  };

  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs min-w-0">
      <span className={`max-w-72 truncate text-foreground ${folder ? 'font-mono' : ''}`} title={folder || undefined}>
        {folder || 'Pasta de gravações do Hub'}
      </span>
      <button type="button" className={link} onClick={() => void choose()}>
        Escolher pasta…
      </button>
      {folder && (
        <button type="button" className={link} onClick={() => updateRecordingPreferences({ folder: '' })}>
          Usar a padrão
        </button>
      )}
      <button type="button" className={`${link} flex items-center gap-1.5`} onClick={() => void open()}>
        <FolderOpen className="w-3.5 h-3.5" aria-hidden /> Abrir pasta
      </button>
      {problem && (
        <span role="alert" className="text-danger">
          {problem}
        </span>
      )}
    </span>
  );
};
