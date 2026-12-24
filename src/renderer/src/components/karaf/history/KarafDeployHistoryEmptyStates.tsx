import React from 'react';
import { Filter, History, UploadCloud } from 'lucide-react';
import { EmptyState, UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';

interface KarafDeployHistoryBlueprintProps {
  onInstall: () => void;
}

/** Ainda não há deploy registrado. */
export const KarafDeployHistoryBlueprint: React.FC<KarafDeployHistoryBlueprintProps> = ({ onInstall }) => (
  <EmptyState
    icon={History}
    title="Nenhum deploy registrado"
    description="Os deploys feitos por esta tela ou por um agente de IA aparecem aqui, com a duração e o motivo da falha."
    action={
      <button type="button" onClick={onInstall} className={UI_PRIMARY_BUTTON_CLASS}>
        <UploadCloud className="w-4 h-4" />
        Instalar bundle
      </button>
    }
  />
);

interface KarafDeployHistoryNoResultsProps {
  onClearFilters: () => void;
}

export const KarafDeployHistoryNoResults: React.FC<KarafDeployHistoryNoResultsProps> = ({ onClearFilters }) => (
  <EmptyState
    icon={Filter}
    title="Nenhum deploy com estes filtros"
    action={
      <button type="button" onClick={onClearFilters} className={UI_BUTTON_CLASS}>
        Limpar filtros
      </button>
    }
  />
);
