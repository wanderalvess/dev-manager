import React from 'react';
import { Trash2 } from 'lucide-react';

interface ContainersStatusBarProps {
  stoppedCount: number;
  isPruning: boolean;
  onPruneClick: () => void;
}

/** As contagens por estado viraram chips em ContainersFilterBar; aqui fica só a limpeza dos parados. */
export const ContainersStatusBar: React.FC<ContainersStatusBarProps> = ({ stoppedCount, isPruning, onPruneClick }) =>
  stoppedCount > 0 ? (
    <div className="mx-7 flex justify-end shrink-0">
      <button
        type="button"
        onClick={onPruneClick}
        disabled={isPruning}
        title="Remover todos os containers parados (docker container prune)"
        className="flex items-center gap-1.5 h-8 px-3 bg-card hover:bg-danger/10 text-muted-foreground hover:text-danger border border-border hover:border-danger/30 rounded-lg text-[13px] font-medium transition cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Limpar parados ({stoppedCount})</span>
      </button>
    </div>
  ) : null;
