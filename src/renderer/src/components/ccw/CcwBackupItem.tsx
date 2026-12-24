import React from 'react';
import { RotateCcw, Trash2, Clock } from 'lucide-react';
import type { RoutineBackupEntry } from '../../../../shared/types';
import { getBackupPath, getPathBaseName } from '../../utils/ccwModalUtils';
import { IconButton } from '../ui/IconButton';
import { UI_BUTTON_CLASS } from '../ui/LoadState';

interface CcwBackupItemProps {
  entry: RoutineBackupEntry;
  restoringBackupPath: string | null;
  /** Outra cópia sendo restaurada ou excluída. */
  disabled: boolean;
  onRestore: (entry: RoutineBackupEntry) => void;
  onDelete: (entry: RoutineBackupEntry) => void;
}

export const CcwBackupItem: React.FC<CcwBackupItemProps> = ({ entry, restoringBackupPath, disabled, onRestore, onDelete }) => {
  const isRestoring = restoringBackupPath === getBackupPath(entry);

  return (
    <div className="p-3 rounded-xl bg-card border border-border/80 flex flex-col @lg:flex-row @lg:items-center justify-between gap-3">
      <div className="space-y-1 min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold font-mono text-foreground truncate max-w-xs" title={entry.fileName}>
            {entry.fileName}
          </span>
          {entry.isPreRollback && (
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-warning/10 text-warning">Cópia antes de restaurar</span>
          )}
          {entry.version?.fileVersion && (
            <span className="text-2xs font-mono font-bold px-1.5 py-0.5 rounded bg-success/10 text-success" title="Versão gravada no executável">
              v{entry.version.fileVersion}
            </span>
          )}
          <span className="text-2xs font-mono text-muted-foreground">{entry.sizeFormatted}</span>
        </div>
        <div className="text-2xs text-muted-foreground flex items-center gap-3 font-mono">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {entry.dateFormatted}
          </span>
          {entry.targetRoutinePath && (
            <span className="truncate" title={entry.targetRoutinePath}>Destino: {getPathBaseName(entry.targetRoutinePath)}</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onRestore(entry)}
          disabled={disabled || !entry.targetRoutinePath}
          title={entry.targetRoutinePath ? undefined : 'O Hub não achou a rotina desta cópia na pasta'}
          className={UI_BUTTON_CLASS}
        >
          <RotateCcw className={`w-3.5 h-3.5 ${isRestoring ? 'animate-spin' : ''}`} />
          {isRestoring ? 'Restaurando…' : 'Restaurar'}
        </button>
        <IconButton label={`Excluir a cópia ${entry.fileName}`} icon={<Trash2 className="w-3.5 h-3.5" />} tone="danger" disabled={disabled} onClick={() => onDelete(entry)} />
      </div>
    </div>
  );
};
