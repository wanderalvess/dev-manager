import React from 'react';
import type { ChangeEvent, RefObject } from 'react';
import { Loader2, Play, RefreshCw, Square } from 'lucide-react';
import type { AutomationProfile } from '../../../../shared/types';
import { formatActiveSteps, runBlockedReason } from '../../utils/environmentStepDisplay';
import { PageHeader } from '../ui/PageHeader';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../ui/LoadState';
import { ProfileMenu } from './ProfileMenu';

interface EnvironmentHeaderProps {
  profiles: AutomationProfile[];
  activeProfile: AutomationProfile | null;
  isRunningProfile: boolean;
  activeStepIndex: number;
  activeStepTotal: number;
  isStoppingAll: boolean;
  importFileInputRef: RefObject<HTMLInputElement>;
  onSelectProfile: (id: string) => void;
  onNewProfile: () => void;
  onDuplicateProfile: () => void;
  onExportProfile: () => void;
  onDeleteProfile: (id: string) => void;
  onImportFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onRun: () => void;
  onStopAll: () => void;
  onRestartAll: () => void;
  onOpenTour: () => void;
}

/** Cabeçalho do Ambiente Dev: qual perfil está em uso e o que se faz com ele, com Subir como ação principal. */
export const EnvironmentHeader: React.FC<EnvironmentHeaderProps> = ({
  profiles,
  activeProfile,
  isRunningProfile,
  activeStepIndex,
  activeStepTotal,
  isStoppingAll,
  importFileInputRef,
  onSelectProfile,
  onNewProfile,
  onDuplicateProfile,
  onExportProfile,
  onDeleteProfile,
  onImportFileChange,
  onRun,
  onStopAll,
  onRestartAll,
  onOpenTour
}) => {
  const isBusy = isRunningProfile || isStoppingAll;
  const blockedReason = runBlockedReason(activeProfile?.steps);

  return (
    <PageHeader
      page="env"
      description={
        // O texto é do usuário e pode ser longo: cortado para não quebrar o cabeçalho em duas linhas.
        <span className="block max-w-md truncate" title={activeProfile?.description || undefined}>
          {activeProfile?.description || 'Sobe serviços, IDE e Karaf na ordem que você definir'}
        </span>
      }
      status={
        isRunningProfile ? (
          <span role="status" className="shrink-0 text-xs bg-accent text-accent-foreground px-2.5 py-0.5 rounded-full font-medium flex items-center gap-1.5">
            <Loader2 className="w-3 h-3 animate-spin" />
            Etapa {activeStepIndex} de {activeStepTotal}
          </span>
        ) : undefined
      }
      onOpenTour={onOpenTour}
      actions={
        <>
          <select
            data-tour="profile-selector"
            value={activeProfile?.id ?? ''}
            onChange={(e) => onSelectProfile(e.target.value)}
            disabled={isBusy}
            aria-label="Perfil do ambiente"
            className="h-9 max-w-xs bg-card border border-input rounded-lg px-3 text-sm font-medium text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring cursor-pointer disabled:opacity-50"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatActiveSteps(p.steps)})
              </option>
            ))}
          </select>

          <ProfileMenu
            profiles={profiles}
            activeProfile={activeProfile}
            importFileInputRef={importFileInputRef}
            disabled={isBusy}
            onNew={onNewProfile}
            onDuplicate={onDuplicateProfile}
            onExport={onExportProfile}
            onDelete={onDeleteProfile}
            onImportFileChange={onImportFileChange}
          />

          <button type="button" onClick={onRestartAll} disabled={isBusy || !!blockedReason} className={UI_BUTTON_CLASS}>
            <RefreshCw className="w-3.5 h-3.5" /> Reiniciar
          </button>
          <button type="button" onClick={onStopAll} disabled={isBusy || !!blockedReason} className={UI_BUTTON_CLASS}>
            {isStoppingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Square className="w-3.5 h-3.5" />}
            {isStoppingAll ? 'Parando…' : 'Parar'}
          </button>
          <button
            type="button"
            data-tour="run-profile-button"
            onClick={onRun}
            disabled={isBusy || !!blockedReason}
            title={blockedReason ?? undefined}
            className={UI_PRIMARY_BUTTON_CLASS}
          >
            {isRunningProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {isRunningProfile ? 'Subindo…' : 'Subir ambiente'}
          </button>
        </>
      }
    />
  );
};
