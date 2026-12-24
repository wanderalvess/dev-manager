import React from 'react';
import { Search, CheckCircle2, History } from 'lucide-react';
import type { RoutineBackupEntry } from '../../../../shared/types';
import { getBackupPath } from '../../utils/ccwModalUtils';
import { EmptyState, LoadState, UI_PRIMARY_BUTTON_CLASS } from '../ui/LoadState';
import { CcwBackupItem } from './CcwBackupItem';

interface CcwRollbackTabProps {
  rollbackRoutine: string;
  onRollbackRoutineChange: (v: string) => void;
  onSearch: () => void;
  isLoadingBackups: boolean;
  /** Texto da última busca concluída; nulo se ainda não se procurou ou se ela falhou. */
  searchedFor: string | null;
  rollbackSuccessMsg: string | null;
  backups: RoutineBackupEntry[];
  restoringBackupPath: string | null;
  deletingBackupPath: string | null;
  onRestore: (entry: RoutineBackupEntry) => void;
  onDelete: (entry: RoutineBackupEntry) => void;
}

export const CcwRollbackTab: React.FC<CcwRollbackTabProps> = ({
  rollbackRoutine,
  onRollbackRoutineChange,
  onSearch,
  isLoadingBackups,
  searchedFor,
  rollbackSuccessMsg,
  backups,
  restoringBackupPath,
  deletingBackupPath,
  onRestore,
  onDelete
}) => {
  const busy = !!restoringBackupPath || !!deletingBackupPath;
  return (
    <div className="space-y-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSearch();
        }}
      >
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-3" />
          <input
            type="text"
            aria-label="Rotina para procurar cópias"
            placeholder="Código ou nome da rotina: 132, PCSIS132"
            value={rollbackRoutine}
            disabled={busy}
            onChange={(e) => onRollbackRoutineChange(e.target.value)}
            className="w-full h-9 bg-card border border-border rounded-lg pl-9 pr-3 text-xs text-foreground font-mono"
          />
        </div>
        <button type="submit" disabled={isLoadingBackups || busy || !rollbackRoutine.trim()} className={UI_PRIMARY_BUTTON_CLASS}>Buscar cópias</button>
      </form>

      {rollbackSuccessMsg && (
        <div role="status" className="p-3 rounded-xl bg-success/10 text-success text-xs flex items-center gap-2 font-bold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{rollbackSuccessMsg}</span>
        </div>
      )}

      <LoadState
        loading={isLoadingBackups}
        loadingLabel="Procurando cópias…"
        isEmpty={backups.length === 0}
        empty={
          searchedFor && (
            <EmptyState icon={History} title={`Nenhuma cópia de ${searchedFor}`} description="O Hub guarda uma cópia .bak quando troca uma rotina com a opção de backup marcada." />
          )
        }
      >
        <div className="space-y-2.5">
          <p className="text-xs text-muted-foreground">{backups.length} {backups.length === 1 ? 'cópia' : 'cópias'}, da mais nova para a mais antiga</p>
          <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
            {backups.map((entry, entryIdx) => (
              <CcwBackupItem
                key={getBackupPath(entry) || entryIdx}
                entry={entry}
                restoringBackupPath={restoringBackupPath}
                disabled={busy}
                onRestore={onRestore}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      </LoadState>
    </div>
  );
};
