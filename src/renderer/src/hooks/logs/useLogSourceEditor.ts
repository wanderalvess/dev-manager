import { useState } from 'react';
import { RealtimeLogSource } from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';

/** Formulário de cadastro/edição dos arquivos de log acompanhados. */
export function useLogSourceEditor(
  sources: RealtimeLogSource[],
  persistSources: (newSources: RealtimeLogSource[], newActiveId?: string) => Promise<boolean>
) {
  const [editingSource, setEditingSource] = useState<Partial<RealtimeLogSource> | null>(null);

  const handleBrowseLogFile = async () => {
    if (!window.electronAPI?.selectFile) return;
    try {
      const selected = await window.electronAPI.selectFile({
        filters: [
          { name: 'Arquivos de Log (*.log, *.out, *.txt)', extensions: ['log', 'out', 'txt'] },
          { name: 'Todos os arquivos (*.*)', extensions: ['*'] }
        ]
      });
      if (selected) {
        setEditingSource((prev) => ({
          ...prev,
          filePath: selected,
          name: prev?.name || selected.split(/[\\/]/).pop()?.replace(/\.(log|out|txt)$/i, '') || 'Novo log'
        }));
      }
    } catch (err) {
      showToast(`Não foi possível escolher o arquivo: ${(err as Error)?.message || err}`, 'error');
    }
  };

  const handleSaveSource = async () => {
    const name = editingSource?.name?.trim();
    const filePath = editingSource?.filePath?.trim();
    if (!editingSource || !name || !filePath) return;
    const newId = editingSource.id || `custom-log-${Date.now()}`;
    const item: RealtimeLogSource = {
      ...editingSource,
      id: newId,
      name,
      filePath,
      encoding: editingSource.encoding || 'utf-8',
      enabled: true
    };

    const updated = editingSource.id
      ? sources.map((s) => (s.id === editingSource.id ? item : s))
      : [...sources, item];
    // Só o arquivo novo é aberto; editar não tira a pessoa do log que ela está lendo
    if (await persistSources(updated, editingSource.id ? undefined : newId)) setEditingSource(null);
  };

  return { editingSource, setEditingSource, handleBrowseLogFile, handleSaveSource };
}
