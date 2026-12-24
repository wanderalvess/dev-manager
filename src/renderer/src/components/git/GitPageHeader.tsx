import React from 'react';
import { RefreshCw } from 'lucide-react';
import { UI_BUTTON_CLASS } from '../ui/LoadState';
import { PageHeader } from '../ui/PageHeader';

interface GitPageHeaderProps {
  projectCount: number;
  /** Repositórios com a branch atual só local e com alterações pendentes: avisos de atenção (somem quando zero). */
  localOnlyCount: number;
  changesCount: number;
  isBusy: boolean;
  onOpenTour: () => void;
  onSync: () => void;
}

export const GitPageHeader: React.FC<GitPageHeaderProps> = ({
  projectCount,
  localOnlyCount,
  changesCount,
  isBusy,
  onOpenTour,
  onSync
}) => (
  <PageHeader
    page="git"
    onOpenTour={onOpenTour}
    description={
      <>
        <span className="tabular-nums">{projectCount}</span> {projectCount === 1 ? 'repositório' : 'repositórios'}
        {changesCount > 0 && (
          <span title="Repositórios com alterações pendentes">
            {' · '}
            <span className="text-warning font-medium tabular-nums">{changesCount}</span> com alterações
          </span>
        )}
        {localOnlyCount > 0 && (
          <span title="Repositórios cuja branch atual ainda não existe no origin">
            {' · '}
            <span className="text-warning font-medium tabular-nums">{localOnlyCount}</span>{' '}
            {localOnlyCount === 1 ? 'só local' : 'só locais'}
          </span>
        )}
      </>
    }
    actions={
      <button
        type="button"
        onClick={onSync}
        disabled={isBusy}
        className={UI_BUTTON_CLASS}
        title="Lê de novo as pastas deste computador; não busca nada do servidor"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin text-primary' : 'text-muted-foreground'}`} />
        Reler repositórios
      </button>
    }
  />
);
