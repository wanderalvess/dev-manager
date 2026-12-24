import React from 'react';
import { FolderOpen, Pencil, Trash2 } from 'lucide-react';
import { RealtimeLogSource } from '../../../../../shared/types';
import { IconButton } from '../../ui/IconButton';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import { Modal } from '../../ui/Modal';
import { requestConfirm } from '../../ui/confirmService';

interface ManageLogSourcesModalProps {
  sources: RealtimeLogSource[];
  editingSource: Partial<RealtimeLogSource> | null;
  setEditingSource: React.Dispatch<React.SetStateAction<Partial<RealtimeLogSource> | null>>;
  persistSources: (newSources: RealtimeLogSource[], newActiveId?: string) => Promise<boolean>;
  onBrowse: () => void;
  onSave: () => void;
  onClose: () => void;
}

const LABEL_CLASS = 'text-xs font-semibold text-foreground block mb-1';
const FIELD_CLASS =
  'w-full h-9 px-2.5 bg-background border border-input rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring';

const ENCODING_LABELS: Record<NonNullable<RealtimeLogSource['encoding']>, string> = {
  'utf-8': 'UTF-8 (padrão)',
  latin1: 'Latin1 / ISO-8859-1',
  'windows-1252': 'Windows-1252 (ANSI, Delphi)'
};

export const ManageLogSourcesModal: React.FC<ManageLogSourcesModalProps> = ({
  sources,
  editingSource,
  setEditingSource,
  persistSources,
  onBrowse,
  onSave,
  onClose
}) => {
  const close = () => {
    onClose();
    setEditingSource(null);
  };

  const remove = async (source: RealtimeLogSource) => {
    const confirmed = await requestConfirm({
      title: `Remover "${source.name}" da lista?`,
      message: 'O Hub deixa de acompanhar este log. O arquivo no disco não é apagado.',
      details: source.filePath,
      confirmLabel: 'Remover',
      tone: 'danger'
    });
    if (!confirmed) return;
    if ((await persistSources(sources.filter((s) => s.id !== source.id))) && editingSource?.id === source.id) {
      setEditingSource(null);
    }
  };

  const removeAll = async () => {
    const confirmed = await requestConfirm({
      title: `Remover os ${sources.length} arquivos da lista?`,
      message: 'O Hub deixa de acompanhar estes logs. Os arquivos no disco não são apagados.',
      details: sources.map((s) => s.name).join(', '),
      confirmLabel: 'Remover todos',
      tone: 'danger'
    });
    if (confirmed && (await persistSources([]))) setEditingSource(null);
  };

  return (
    <Modal
      open
      onClose={close}
      size="lg"
      title="Arquivos de log"
      description="Os arquivos que você acompanha em Logs em Tempo Real."
      closeOnBackdrop={false}
      closeOnEscape={false}
    >
      <form
        className="space-y-3 pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
      >
        <div>
          <label htmlFor="log-source-path" className={LABEL_CLASS}>Caminho do arquivo</label>
          <div className="flex items-center gap-2">
            <input
              id="log-source-path"
              type="text"
              value={editingSource?.filePath || ''}
              onChange={(e) => setEditingSource((prev) => ({ ...prev, filePath: e.target.value }))}
              placeholder="C:\meu-servico\logs\saida.log"
              className={`${FIELD_CLASS} font-mono`}
            />
            <button type="button" onClick={onBrowse} className={`${UI_BUTTON_CLASS} shrink-0`}>
              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
              Procurar...
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="log-source-name" className={LABEL_CLASS}>Nome</label>
            <input
              id="log-source-name"
              type="text"
              value={editingSource?.name || ''}
              onChange={(e) => setEditingSource((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="API Backend"
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="log-source-encoding" className={LABEL_CLASS}>Codificação</label>
            <select
              id="log-source-encoding"
              value={editingSource?.encoding || 'utf-8'}
              onChange={(e) =>
                setEditingSource((prev) => ({ ...prev, encoding: e.target.value as RealtimeLogSource['encoding'] }))
              }
              className={FIELD_CLASS}
            >
              {Object.entries(ENCODING_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted-foreground">Se os acentos saírem trocados, mude aqui.</p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          {editingSource && (
            <button type="button" onClick={() => setEditingSource(null)} className={UI_BUTTON_CLASS}>
              Cancelar
            </button>
          )}
          <button
            type="submit"
            disabled={!editingSource?.name?.trim() || !editingSource?.filePath?.trim()}
            className={UI_PRIMARY_BUTTON_CLASS}
          >
            {editingSource?.id ? 'Salvar alterações' : 'Adicionar arquivo'}
          </button>
        </div>
      </form>

      {sources.length > 0 && (
        <ul aria-label="Arquivos cadastrados" className="border-t border-border divide-y divide-border">
          {sources.map((source) => (
            <li key={source.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground truncate">{source.name}</p>
                <p className="text-2xs text-muted-foreground font-mono truncate" title={source.filePath}>
                  {source.filePath}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <IconButton
                  size="sm"
                  label={`Editar ${source.name}`}
                  icon={<Pencil className="w-3.5 h-3.5" />}
                  onClick={() => setEditingSource(source)}
                />
                <IconButton
                  size="sm"
                  tone="danger"
                  label={`Remover ${source.name}`}
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => void remove(source)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {sources.length > 1 && (
        <button
          type="button"
          onClick={() => void removeAll()}
          className="mt-2 text-xs font-medium text-danger hover:underline cursor-pointer"
        >
          Remover todos
        </button>
      )}
    </Modal>
  );
};
