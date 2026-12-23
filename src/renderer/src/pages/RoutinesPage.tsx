import React, { useState } from 'react';
import { CcwRoutineModal } from '../components/CcwRoutineModal';
import { DelphiBuildModal } from '../components/delphi/DelphiBuildModal';
import { RoutineDependenciesModal } from '../components/routines/RoutineDependenciesModal';
import { RoutineRequirementsModal } from '../components/routines/RoutineRequirementsModal';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { ROUTINES_TOUR_STEPS, ROUTINES_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/routinesTour';
import { shouldShowKarafWarningBanner } from '../utils/routineLaunchUiUtils';
import { CcwInitialTab, buildModuleOptions, filterRoutines, splitFavorites } from '../utils/routinesPageUtils';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useKarafStatus } from '../hooks/routines/useKarafStatus';
import { useRoutinesCatalog } from '../hooks/routines/useRoutinesCatalog';
import { useMappedPrograms } from '../hooks/routines/useMappedPrograms';
import { useRoutineLaunch } from '../hooks/routines/useRoutineLaunch';
import { useRoutineRequirements } from '../hooks/routines/useRoutineRequirements';
import { RoutinesHeader } from '../components/routines/RoutinesHeader';
import { KarafWarningBanner, AppPathWarning } from '../components/routines/RoutinesAlerts';
import { LaunchFeedbackBanner } from '../components/routines/LaunchFeedbackBanner';
import { MappedProgramsPanel } from '../components/routines/MappedProgramsPanel';
import { RoutinesCatalogList } from '../components/routines/RoutinesCatalogList';

interface RoutinesPageProps {
  onNavigateToSettings?: () => void;
  onNavigateToEnv?: () => void;
  settingsVersion?: number;
}

export const RoutinesPage: React.FC<RoutinesPageProps> = ({
  onNavigateToSettings,
  onNavigateToEnv,
  settingsVersion
}) => {
  const tour = usePageTour(ROUTINES_TOUR_STORAGE_KEY);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedModule, setSelectedModule] = useState<string>('TODOS');

  const [isDelphiBuildOpen, setIsDelphiBuildOpen] = useState<boolean>(false);
  const [isRoutine814Open, setIsRoutine814Open] = useState<boolean>(false);

  // Modal de Download & Atualização via Central de Controle (CCW)
  const [isCcwModalOpen, setIsCcwModalOpen] = useState<boolean>(false);
  const [ccwInitialRoutine, setCcwInitialRoutine] = useState<string>('');
  const [ccwInitialTab, setCcwInitialTab] = useState<CcwInitialTab>('download');

  const handleOpenCcwModal = (routineName?: string, tab: CcwInitialTab = 'download') => {
    setCcwInitialRoutine(routineName || '');
    setCcwInitialTab(tab);
    setIsCcwModalOpen(true);
  };

  const {
    karafStatus,
    setKarafStatus,
    isCheckingKaraf,
    checkKaraf
  } = useKarafStatus();
  const { routines, isLoading, loadRoutines, handleToggleFavorite } = useRoutinesCatalog(checkKaraf);
  const {
    mappedPrograms,
    runningMappedId,
    isAddingProgram,
    appPath,
    winthorStartActive,
    handleAddMappedProgram,
    handleRenameMappedProgram,
    handleRenameMappedProgramBlur,
    handleRemoveMappedProgram,
    handleLaunchMappedProgram,
    mappedLaunchError
  } = useMappedPrograms(settingsVersion, loadRoutines);
  usePageRefresh('routines', loadRoutines);
  const { runningId, launchFeedback, setLaunchFeedback, handleLaunchRoutine } = useRoutineLaunch(setKarafStatus);
  // Antes de abrir, confere no banco o que a rotina exige
  const requirements = useRoutineRequirements(handleLaunchRoutine);

  const modules = buildModuleOptions(routines);
  const filteredRoutines = filterRoutines(routines, searchTerm, selectedModule);
  const { favoriteRoutines, otherRoutines } = splitFavorites(filteredRoutines);

  return (
    <div className="h-full flex flex-col px-4 py-3 md:px-5 md:py-4 space-y-3 overflow-hidden max-w-full select-none">
      <RoutinesHeader
        routinesCount={routines.length}
        filteredCount={filteredRoutines.length}
        mappedProgramsCount={mappedPrograms.length}
        appPath={appPath}
        winthorStartActive={winthorStartActive}
        karafStatus={karafStatus}
        isCheckingKaraf={isCheckingKaraf}
        isLoading={isLoading}
        searchTerm={searchTerm}
        selectedModule={selectedModule}
        modules={modules}
        onSearchChange={setSearchTerm}
        onModuleChange={setSelectedModule}
        onOpenCcwModal={handleOpenCcwModal}
        onRefresh={loadRoutines}
        onOpenDelphiBuild={() => setIsDelphiBuildOpen(true)}
        onOpenRoutine814={() => setIsRoutine814Open(true)}
        onOpenTour={tour.open}
      />

      {shouldShowKarafWarningBanner(karafStatus, winthorStartActive) && !launchFeedback?.karafOffline && (
        <KarafWarningBanner
          karafStatus={karafStatus}
          isCheckingKaraf={isCheckingKaraf}
          onNavigateToEnv={onNavigateToEnv}
          onCheckKaraf={checkKaraf}
        />
      )}

      {launchFeedback && (
        <LaunchFeedbackBanner
          feedback={launchFeedback}
          onNavigateToEnv={onNavigateToEnv}
          onNavigateToSettings={onNavigateToSettings}
          onLaunchDirect={() => handleLaunchRoutine(launchFeedback.routine, true)}
          onClose={() => setLaunchFeedback(null)}
        />
      )}

      {!appPath && <AppPathWarning onNavigateToSettings={onNavigateToSettings} />}

      <MappedProgramsPanel
        mappedPrograms={mappedPrograms}
        runningMappedId={runningMappedId}
        launchError={mappedLaunchError}
        isAddingProgram={isAddingProgram}
        onAdd={handleAddMappedProgram}
        onRename={handleRenameMappedProgram}
        onRenameBlur={handleRenameMappedProgramBlur}
        onLaunch={handleLaunchMappedProgram}
        onRemove={handleRemoveMappedProgram}
      />

      {/* Área rolável: catálogo de rotinas (favoritas + todas) rola independente do cabeçalho */}
      <RoutinesCatalogList
        routinesCount={routines.length}
        favoriteRoutines={favoriteRoutines}
        otherRoutines={otherRoutines}
        runningId={runningId ?? requirements.checkingId}
        onNavigateToSettings={onNavigateToSettings}
        onToggleFavorite={handleToggleFavorite}
        onLaunch={(routine) => void requirements.open(routine)}
        onOpenCcwModal={handleOpenCcwModal}
      />

      {/* Montado só quando aberto: cada abertura começa limpa (sem a rotina, o erro ou a lista da vez anterior) */}
      {isCcwModalOpen && (
        <CcwRoutineModal
          isOpen
          onClose={() => setIsCcwModalOpen(false)}
          onSuccess={loadRoutines}
          initialRoutineName={ccwInitialRoutine}
          initialTab={ccwInitialTab}
          appPath={appPath}
          moduleOptions={modules.filter((m) => m !== 'TODOS' && m !== 'Raiz')}
        />
      )}

      <RoutineDependenciesModal
        open={isRoutine814Open}
        onClose={() => setIsRoutine814Open(false)}
        routine={routines.find((r) => /(^|[^0-9])814([^0-9]|$)/.test(r.name))}
        onLaunch={(routine) => handleLaunchRoutine(routine)}
      />

      {requirements.prompt && <RoutineRequirementsModal key={requirements.prompt.routine.id} prompt={requirements.prompt} onClose={requirements.close} onLaunch={requirements.launchNow} />}

      <DelphiBuildModal open={isDelphiBuildOpen} onClose={() => setIsDelphiBuildOpen(false)} />

      <OnboardingTour
        steps={ROUTINES_TOUR_STEPS}
        isOpen={tour.isOpen}
        onClose={tour.close}
        storageKey={ROUTINES_TOUR_STORAGE_KEY}
      />
    </div>
  );
};
