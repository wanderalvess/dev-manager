import React from 'react';
import { GitMerge, History, Pencil, Play, Square } from 'lucide-react';
import type { DeployProfile } from '../../../../shared/types';
import { countEnabledSteps, runProfileButtonLabel } from '../../utils/deployProfileUtils';
import { getAppPage } from '../../utils/appPages';
import { PageHeader } from '../ui/PageHeader';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../ui/LoadState';
import { DeployProfileMenu } from './DeployProfileMenu';

interface DeployHeaderProps {
  profiles: DeployProfile[];
  activeProfile: DeployProfile | null;
  activeProfileId: string;
  isDeploying: boolean;
  runningStepId?: string | null;
  isDiagRunning?: string | null;
  onOpenTour: () => void;
  onSelectProfile: (id: string) => void;
  onEditProfile: () => void;
  onNewProfile: () => void;
  onDuplicateProfile: () => void;
  onExportProfile: () => void;
  onImportProfile: () => void;
  onOpenHistory: () => void;
  onOpenKaraf: () => void;
  onOpenChainModal: () => void;
  onAbort: () => void;
  onRun: () => void;
}

export const DeployHeader: React.FC<DeployHeaderProps> = ({
  profiles,
  activeProfile,
  activeProfileId,
  isDeploying,
  runningStepId,
  isDiagRunning,
  onOpenTour,
  onSelectProfile,
  onEditProfile,
  onNewProfile,
  onDuplicateProfile,
  onExportProfile,
  onImportProfile,
  onOpenHistory,
  onOpenKaraf,
  onOpenChainModal,
  onAbort,
  onRun
}) => {
  const { enabledCount, totalCount } = countEnabledSteps(activeProfile);
  const isBusy = isDeploying || !!runningStepId || !!isDiagRunning;
  const { label: karafLabel, icon: KarafIcon } = getAppPage('karaf');

  return (
    <PageHeader
      page="deploy"
      description={activeProfile?.description}
      onOpenTour={onOpenTour}
      tabs={
        <div className="flex flex-wrap items-center gap-2">
          <select
            data-tour="select-deploy-profile"
            aria-label="Perfil de deploy"
            value={activeProfileId}
            onChange={(e) => onSelectProfile(e.target.value)}
            disabled={isBusy}
            className="h-9 bg-card border border-input rounded-lg px-3 text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring transition-colors max-w-[240px]"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            data-tour="edit-deploy-profile"
            onClick={onEditProfile}
            disabled={!activeProfile || isBusy}
            className={UI_BUTTON_CLASS}
          >
            <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
            Editar perfil
          </button>

          <DeployProfileMenu
            hasActiveProfile={!!activeProfile}
            onNew={onNewProfile}
            onDuplicate={onDuplicateProfile}
            onExport={onExportProfile}
            onImport={onImportProfile}
          />
        </div>
      }
      actions={
        <>
          <button type="button" onClick={onOpenHistory} className={UI_BUTTON_CLASS} title="Últimas execuções dos perfis">
            <History className="w-4 h-4 text-muted-foreground" />
            Histórico
          </button>

          <button type="button" onClick={onOpenKaraf} className={UI_BUTTON_CLASS} title={`Abrir a tela ${karafLabel}`}>
            <KarafIcon className="w-4 h-4 text-muted-foreground" />
            {karafLabel}
          </button>

          <button
            type="button"
            onClick={onOpenChainModal}
            disabled={isBusy}
            className={UI_BUTTON_CLASS}
            title="Compilar vários projetos em ordem, levando a versão de um para o pom.xml do próximo"
          >
            <GitMerge className="w-4 h-4 text-muted-foreground" />
            Cadeia multi-módulos
          </button>

          {isBusy ? (
            <button
              type="button"
              onClick={onAbort}
              className="h-9 px-3 rounded-lg font-semibold text-sm inline-flex items-center gap-1.5 transition-colors bg-destructive hover:bg-destructive/90 text-destructive-foreground cursor-pointer"
              title={isDeploying ? 'Interromper o perfil' : isDiagRunning ? 'Interromper o diagnóstico' : 'Interromper a etapa'}
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Cancelar
            </button>
          ) : (
            // Botão desativado não mostra dica: por isso o title fica em volta dele.
            <span title={enabledCount === 0 ? 'Marque ao menos uma etapa' : undefined}>
              <button
                type="button"
                data-tour="run-active-profile"
                onClick={onRun}
                disabled={!activeProfile || enabledCount === 0}
                className={UI_PRIMARY_BUTTON_CLASS}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {runProfileButtonLabel(enabledCount, totalCount)}
              </button>
            </span>
          )}
        </>
      }
    />
  );
};
