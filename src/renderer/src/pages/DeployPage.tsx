import React from 'react';
import { GitProjectInfo } from '../../../shared/types';
import { OsgiResolutionDiagnosticCard } from '../components/OsgiResolutionDiagnosticCard';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { DEPLOY_TOUR_STEPS, DEPLOY_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/deployTour';
import { AlteredPomsBanner } from '../components/deploy/AlteredPomsBanner';
import { DeployHeader } from '../components/deploy/DeployHeader';
import { DeployKarafAlerts } from '../components/deploy/DeployKarafAlerts';
import { DeployStepsPanel } from '../components/deploy/DeployStepsPanel';
import { DeployModalsHost } from '../components/deploy/modals/DeployModalsHost';
import { useDeployProfiles } from '../hooks/deploy/useDeployProfiles';
import { useDeployRunner } from '../hooks/deploy/useDeployRunner';
import { useDeployModals } from '../hooks/deploy/useDeployModals';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useKarafStatus } from '../hooks/deploy/useKarafStatus';
import { requestRoutinesArea } from '../utils/routinesDeepLink';
import { failedStepContextPath } from '../utils/deployProfileUtils';
import { useTabActivity } from '../hooks/app/useTabActivity';

interface DeployPageProps {
  projects: GitProjectInfo[];
  onNavigateToSettings?: () => void;
  onNavigateToKaraf?: () => void;
  settingsVersion?: number;
}

export const DeployPage: React.FC<DeployPageProps> = ({
  projects,
  onNavigateToSettings,
  onNavigateToKaraf,
  settingsVersion
}) => {
  const tour = usePageTour(DEPLOY_TOUR_STORAGE_KEY);
  const modals = useDeployModals();
  const karaf = useKarafStatus();
  usePageRefresh('deploy', karaf.checkKaraf);
  const deployProfiles = useDeployProfiles(settingsVersion);
  const { profiles, activeProfile, activeProfileId } = deployProfiles;
  const runner = useDeployRunner({
    profiles,
    activeProfile,
    setActiveProfileId: deployProfiles.setActiveProfileId
  });
  useTabActivity('deploy', 'running', 'Deploy em andamento', runner.isDeploying || !!runner.runningStepId);

  const handleSelectProfile = (id: string) => {
    void deployProfiles.selectProfile(id);
    runner.resetProgress();
  };

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4 overflow-hidden">
      {/* Input oculto para importação de perfil JSON */}
      <input
        type="file"
        ref={deployProfiles.fileInputRef}
        onChange={deployProfiles.handleImportProfileFile}
        accept=".json"
        className="hidden"
      />

      <DeployHeader
        profiles={profiles}
        activeProfile={activeProfile}
        activeProfileId={activeProfileId}
        isDeploying={runner.isDeploying}
        runningStepId={runner.runningStepId}
        isDiagRunning={runner.isDiagRunning}
        onOpenTour={tour.open}
        onSelectProfile={handleSelectProfile}
        onEditProfile={() => modals.openProfileEditor(activeProfile)}
        onNewProfile={() => modals.openProfileEditor(null)}
        onDuplicateProfile={deployProfiles.handleDuplicateProfile}
        onExportProfile={deployProfiles.handleExportProfile}
        onImportProfile={deployProfiles.handleImportProfileClick}
        onOpenHistory={modals.handleOpenHistory}
        onOpenKaraf={() => onNavigateToKaraf?.()}
        onOpenChainModal={() => modals.setIsChainModalOpen(true)}
        onAbort={runner.handleAbortDeploy}
        onRun={runner.handleRunActiveProfile}
      />

      <AlteredPomsBanner />

      {/* Grid Principal: o console fica no dock global (Ctrl+`) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 min-w-0">
        <div
          className={`${runner.activeResolutionDiag ? 'lg:col-span-5 xl:col-span-4' : 'lg:col-span-12'} flex flex-col space-y-3 min-w-0 min-h-[320px] lg:min-h-0 overflow-y-auto pr-1`}
        >
          <DeployKarafAlerts
            karafValid={deployProfiles.karafValid}
            karafPath={deployProfiles.karafPath}
            showOfflineAlert={deployProfiles.activeProfileNeedsKaraf && karaf.isKarafOnline === false}
            isStartingKaraf={karaf.isStartingKaraf}
            onNavigateToSettings={onNavigateToSettings}
            onStartKaraf={karaf.handleStartEmbeddedKaraf}
          />

          <DeployStepsPanel
            activeProfile={activeProfile}
            isDeploying={runner.isDeploying}
            runningStepId={runner.runningStepId}
            isDiagRunning={runner.isDiagRunning}
            currentProgress={runner.currentProgress}
            stepStatuses={runner.stepStatuses}
            stepExecutionTimes={runner.stepExecutionTimes}
            onBuildQueue={() => modals.setIsQueueModalOpen(true)}
            onRunStep={runner.handleRunSingleStep}
            onCancelStep={runner.handleAbortDeploy}
            onToggleStep={deployProfiles.handleToggleStep}
            onToggleAllSteps={deployProfiles.handleToggleAllSteps}
            onRunFromStep={runner.handleRunFromStep}
          />
        </div>

        {runner.activeResolutionDiag && (
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col space-y-3 min-w-0 lg:min-h-0 overflow-y-auto pr-1">
            <OsgiResolutionDiagnosticCard
              diagnostic={runner.activeResolutionDiag}
              isDeploying={runner.isDeploying}
              runningStepId={runner.runningStepId}
              matchedProfile={profiles.find(
                (p) =>
                  p.id === runner.activeResolutionDiag?.matchedProfileId ||
                  p.name === runner.activeResolutionDiag?.matchedProfileName
              )}
              onExecuteMatchedProfile={runner.handleExecuteMatchedProfile}
              onExecuteMatchedSteps={runner.handleExecuteMatchedSteps}
              contextProjectPath={failedStepContextPath(activeProfile, runner.stepStatuses)}
              onRunActiveProfile={runner.handleRunActiveProfile}
              onOpenBundles={() => modals.setIsBundlesModalOpen(true)}
              onOpenCatalog={() => requestRoutinesArea('services')}
              onInstallReleaseFeature={runner.handleInstallReleaseFeature}
              onRunSuggestedDiagnostic={runner.handleRunSuggestedDiagnostic}
              onDismiss={() => runner.setActiveResolutionDiag(null)}
            />
          </div>
        )}
      </div>

      <DeployModalsHost
        modals={modals}
        projects={projects}
        activeProfile={activeProfile}
        onSaveProfile={deployProfiles.handleSaveProfile}
        onDeleteProfile={deployProfiles.handleDeleteProfile}
        onRunProfile={(profile) => {
          handleSelectProfile(profile.id);
          // Roda o perfil recebido: o ativo da tela ainda é o anterior neste instante.
          void runner.runProfile(profile);
        }}
      />

      <OnboardingTour
        steps={DEPLOY_TOUR_STEPS}
        isOpen={tour.isOpen}
        onClose={tour.close}
        storageKey={DEPLOY_TOUR_STORAGE_KEY}
      />
    </div>
  );
};
