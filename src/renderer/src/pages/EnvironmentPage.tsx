import React, { useMemo, useState } from 'react';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { ENV_TOUR_STEPS, ENV_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/environmentTour';
import { ServiceStatus, AutomationProfile, getWebPort, getWebUrl } from '../../../shared/types';
import { ProfileEditorModal } from '../components/ProfileEditorModal';
import type { SettingsTab } from '../components/settings/settingsSearchData';
import { EnvironmentConfigWarning } from '../components/environment/EnvironmentConfigWarning';
import { EnvironmentHeader } from '../components/environment/EnvironmentHeader';
import { ProfileStepper } from '../components/environment/ProfileStepper';
import { PortsMonitor } from '../components/environment/PortsMonitor';
import { QuickLinks } from '../components/environment/QuickLinks';
import { StepCardsPanel } from '../components/environment/StepCardsPanel';
import { NetworkInfoCard } from '../components/environment/NetworkInfoCard';
import { DiagnosticsPanel } from '../components/environment/DiagnosticsPanel';
import { SystemHealthDashboard } from '../components/environment/SystemHealthDashboard';
import { LoadState } from '../components/ui/LoadState';
import { useEnvironmentProfiles } from '../hooks/environment/useEnvironmentProfiles';
import { useEnvironmentStatus } from '../hooks/environment/useEnvironmentStatus';
import { useEnvironmentLogs } from '../hooks/environment/useEnvironmentLogs';
import { useEnvironmentProfileRun } from '../hooks/environment/useEnvironmentProfileRun';
import { useEnvironmentStepActions } from '../hooks/environment/useEnvironmentStepActions';
import { useEnvironmentServiceActions } from '../hooks/environment/useEnvironmentServiceActions';
import { filterTracked, resolveStepStates } from '../utils/environmentStepDisplay';

interface EnvironmentPageProps {
  services: ServiceStatus[];
  onRefreshServices: () => void;
  onNavigateToSettings?: (tab: SettingsTab) => void;
  onNavigateToHelp?: (search?: string) => void;
  isActive?: boolean;
  settingsVersion?: number;
}

export const EnvironmentPage: React.FC<EnvironmentPageProps> = ({
  services,
  onRefreshServices,
  onNavigateToSettings,
  onNavigateToHelp,
  isActive,
  settingsVersion
}) => {
  const tour = usePageTour(ENV_TOUR_STORAGE_KEY);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<AutomationProfile | null>(null);

  // A ordem dos hooks preserva a ordem original dos efeitos (configurações antes do polling).
  const profilesState = useEnvironmentProfiles(settingsVersion);
  const { settings, activeProfile, profiles } = profilesState;

  const status = useEnvironmentStatus({
    onRefreshServices,
    isActive,
    settingsRef: profilesState.settingsRef
  });
  const { ports, processes, refreshAllStatus } = status;

  const { setLogs } = useEnvironmentLogs({ refreshAllStatus });

  // O status também traz os alvos das etapas do perfil; o painel de monitorados só mostra (e só para) os da lista da pessoa
  const trackedServices = useMemo(() => filterTracked(services, settings?.trackedServices), [services, settings?.trackedServices]);
  const trackedProcesses = useMemo(() => filterTracked(processes, settings?.trackedProcesses), [processes, settings?.trackedProcesses]);

  const serviceActions = useEnvironmentServiceActions({ services: trackedServices, refreshAllStatus });
  const profileRun = useEnvironmentProfileRun({
    activeProfile,
    refreshAllStatus,
    setLogs,
    setActionLoading: serviceActions.setActionLoading
  });
  const stepActions = useEnvironmentStepActions({ activeProfile, refreshAllStatus });

  const { isRunningProfile, currentRunningStepId } = profileRun;
  const karafDebugPort = settings?.karafDebugPort;
  const stepStates = useMemo(
    () =>
      resolveStepStates(activeProfile?.steps ?? [], {
        isRunningProfile,
        currentRunningStepId,
        services,
        processes,
        ports,
        karafDebugPort
      }),
    [activeProfile, isRunningProfile, currentRunningStepId, services, processes, ports, karafDebugPort]
  );

  const openProfileEditor = (profile: AutomationProfile | null) => {
    setEditingProfile(profile);
    setIsProfileModalOpen(true);
  };

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4 overflow-y-auto lg:overflow-hidden overflow-x-hidden">
      <EnvironmentHeader
        profiles={profiles}
        activeProfile={activeProfile}
        isRunningProfile={isRunningProfile}
        activeStepIndex={profileRun.activeStepIndex}
        activeStepTotal={profileRun.activeStepTotal}
        isStoppingAll={serviceActions.actionLoading === 'stop-all'}
        importFileInputRef={profilesState.importFileInputRef}
        onSelectProfile={profilesState.handleSelectProfile}
        onNewProfile={() => openProfileEditor(null)}
        onDuplicateProfile={profilesState.handleDuplicateProfile}
        onExportProfile={() => profilesState.handleExportProfile(activeProfile || undefined)}
        onDeleteProfile={profilesState.handleDeleteProfile}
        onImportFileChange={profilesState.handleImportFileChange}
        onRun={profileRun.handleRunActiveProfile}
        onStopAll={profileRun.handleStopActiveProfile}
        onRestartAll={profileRun.handleRestartActiveProfile}
        onOpenTour={tour.open}
      />

      <EnvironmentConfigWarning
        missingPaths={profilesState.missingRequiredPaths}
        onNavigateToSettings={onNavigateToSettings && (() => onNavigateToSettings('dirs'))}
      />

      <LoadState
        error={profiles.length === 0 ? profilesState.loadError : null}
        errorTitle="Não foi possível ler os perfis"
        onRetry={profilesState.reload}
      >
        {stepStates.length > 0 && <ProfileStepper states={stepStates} />}

        {/* Etapas à esquerda; portas, rede e monitorados à direita (o console fica no dock global) */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0 min-w-0">
          <div className="lg:col-span-6 xl:col-span-7 flex flex-col space-y-4 min-w-0 lg:overflow-y-auto lg:pr-2 lg:pb-2">
            <StepCardsPanel
              states={stepStates}
              stepActionLoading={stepActions.stepActionLoading}
              isRunningProfile={isRunningProfile}
              onEditSteps={() => openProfileEditor(activeProfile)}
              onToggleEnabled={profilesState.handleToggleStepEnabled}
              onRun={stepActions.handleRunStep}
              onStop={stepActions.handleStopStep}
              onRestart={stepActions.handleRestartStep}
              onToggleService={stepActions.handleToggleServiceStep}
            />
          </div>

          <div className="lg:col-span-6 xl:col-span-5 flex flex-col space-y-4 min-w-0 lg:overflow-y-auto lg:pr-2 lg:pb-2">
            <PortsMonitor
              ports={ports}
              isChecking={status.isCheckingPorts}
              onNavigateToSettings={onNavigateToSettings && (() => onNavigateToSettings('debug'))}
              onNavigateToHelp={onNavigateToHelp}
            />

            <QuickLinks
              webPort={getWebPort(settings, ports)}
              webPortalUrl={getWebUrl(settings, '', ports)}
              karafConsoleUrl={getWebUrl(settings, '/system/console', ports)}
              hasKarafPath={!!settings?.karafPath}
              webHealth={status.webHealth}
              onOpenLink={(url) => window.electronAPI?.openExternal(url)}
            />

            {status.networkIps && <NetworkInfoCard networkIps={status.networkIps} onRefresh={status.fetchNetworkIps} />}

            <DiagnosticsPanel
              services={trackedServices}
              processes={trackedProcesses}
              hasTracked={[...(settings?.trackedServices ?? []), ...(settings?.trackedProcesses ?? [])].some((t) => t.enabled !== false)}
              actionLoading={serviceActions.actionLoading}
              onStartService={serviceActions.handleStartService}
              onStopService={serviceActions.handleStopService}
              onBatchStart={serviceActions.handleBatchStartServices}
              onBatchStop={serviceActions.handleBatchStopServices}
              onKillProcess={serviceActions.handleKillProcess}
              onNavigateToSettings={onNavigateToSettings && (() => onNavigateToSettings('debug'))}
            />

            <SystemHealthDashboard isActive={Boolean(isActive)} />
          </div>
        </div>
      </LoadState>

      <ProfileEditorModal
        isOpen={isProfileModalOpen}
        onClose={() => {
          setIsProfileModalOpen(false);
          setEditingProfile(null);
        }}
        profile={editingProfile}
        onSave={profilesState.handleSaveProfile}
      />

      <OnboardingTour
        steps={ENV_TOUR_STEPS}
        isOpen={tour.isOpen}
        onClose={tour.close}
        storageKey={ENV_TOUR_STORAGE_KEY}
      />
    </div>
  );
};
