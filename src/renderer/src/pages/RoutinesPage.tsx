import React, { useCallback, useEffect, useState } from 'react';
import { CcwRoutineModal } from '../components/CcwRoutineModal';
import { DelphiBuildModal } from '../components/delphi/DelphiBuildModal';
import { Routine801Area } from '../components/routine801/Routine801Area';
import { RoutineRequirementsModal } from '../components/routines/RoutineRequirementsModal';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { ROUTINES_TOUR_STEPS, ROUTINES_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/routinesTour';
import { Modal } from '../components/ui/Modal';
import type { RoutineItem } from '../../../shared/types';
import { showNotice } from '../components/ui/confirmService';
import { winthorStartInstallerUrl, type LaunchAction, type TrailInput } from '../utils/launchTrail';
import { shouldShowKarafWarningBanner } from '../utils/routineLaunchUiUtils';
import { buildModuleOptions, type CcwInitialTab } from '../utils/routinesPageUtils';
import { initialRoutinesArea, onRoutinesAreaRequested, rememberRoutinesArea, type RoutinesArea } from '../utils/routinesDeepLink';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useKarafStatus } from '../hooks/routines/useKarafStatus';
import { useRoutinesCatalog } from '../hooks/routines/useRoutinesCatalog';
import { useMappedPrograms } from '../hooks/routines/useMappedPrograms';
import { useRoutineLaunch } from '../hooks/routines/useRoutineLaunch';
import { useRoutineRequirements } from '../hooks/routines/useRoutineRequirements';
import { RoutinesHeader } from '../components/routines/RoutinesHeader';
import { areaPanelId, areaTabId, RoutinesAreaTabs } from '../components/routines/RoutinesAreaTabs';
import { KarafWarningBanner } from '../components/routines/RoutinesAlerts';
import { LaunchFeedbackBanner } from '../components/routines/LaunchFeedbackBanner';
import { MappedProgramsPanel } from '../components/routines/MappedProgramsPanel';
import { RoutinesListArea } from '../components/routines/RoutinesListArea';
import { WtaObjectsArea } from '../components/routines/WtaObjectsArea';

interface RoutinesPageProps {
  onNavigateToSettings?: () => void;
  onNavigateToEnv?: () => void;
  onNavigateToWinthor?: () => void;
  settingsVersion?: number;
}

export const RoutinesPage: React.FC<RoutinesPageProps> = ({ onNavigateToSettings, onNavigateToEnv, onNavigateToWinthor, settingsVersion }) => {
  const tour = usePageTour(ROUTINES_TOUR_STORAGE_KEY);
  const [area, setArea] = useState<RoutinesArea>(initialRoutinesArea);
  // Uma área só consulta o WTA depois de aberta, e fica montada para não perder busca e seleção
  const [visited, setVisited] = useState<Set<RoutinesArea>>(() => new Set([area]));
  const [objectsCount, setObjectsCount] = useState<string>();
  const [servicesCount, setServicesCount] = useState<number>();
  const [isDelphiBuildOpen, setIsDelphiBuildOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [ccwModal, setCcwModal] = useState<{ routine?: string; tab: CcwInitialTab } | null>(null);

  const openArea = useCallback((next: RoutinesArea) => {
    setArea(next);
    setVisited((prev) => (prev.has(next) ? prev : new Set(prev).add(next)));
  }, []);
  useEffect(() => rememberRoutinesArea(area), [area]);
  useEffect(() => onRoutinesAreaRequested(openArea), [openArea]);

  const { karafStatus, setKarafStatus, isCheckingKaraf, checkKaraf } = useKarafStatus();
  const { routines, isLoading, loadError, loadRoutines, handleToggleFavorite } = useRoutinesCatalog();
  const {
    mappedPrograms,
    runningMappedId,
    isAddingProgram,
    appPath,
    folderState,
    reload,
    winthorStartActive,
    handleAddMappedProgram,
    handleRenameMappedProgram,
    handleRenameMappedProgramBlur,
    handleRemoveMappedProgram,
    handleLaunchMappedProgram,
    mappedLaunchError
  } = useMappedPrograms(settingsVersion, loadRoutines);
  // O estado do WTA vem à parte: um WTA lento não atrasa a lista
  useEffect(() => void checkKaraf(), [checkKaraf, settingsVersion]);
  const refresh = () => {
    void checkKaraf();
    return reload();
  };
  usePageRefresh('routines', refresh);
  const { runningId, launchFeedback, setLaunchFeedback, handleLaunchRoutine } = useRoutineLaunch(setKarafStatus);
  // Antes de abrir, confere no banco o que a rotina exige
  const requirements = useRoutineRequirements(handleLaunchRoutine);

  const inspectRequirements = async (routine: Parameters<typeof requirements.inspect>[0]) => {
    const message = await requirements.inspect(routine);
    if (message) await showNotice({ title: routine.name, message });
  };

  const launchOf = (routine: RoutineItem): Omit<TrailInput, 'fileName'> => ({
    karaf: karafStatus,
    startEnabled: winthorStartActive,
    phase: requirements.checkingId === routine.id ? 'checking' : runningId === routine.id ? 'launching' : 'idle',
    feedback: launchFeedback?.id === routine.id ? launchFeedback : null
  });

  const runLaunchAction = (action: Exclude<LaunchAction, 'version'>, routine: RoutineItem) => {
    if (action === 'retry') void requirements.open(routine);
    else if (action === 'direct') void handleLaunchRoutine(routine, true);
    else if (action === 'objects') openArea('objects');
    else if (action === 'winthor') onNavigateToWinthor?.();
    else if (action === 'settings') onNavigateToSettings?.();
    else if (action === 'download-start') void window.electronAPI?.openExternal?.(winthorStartInstallerUrl(karafStatus?.wtaUrl));
    else {
      setLaunchFeedback(null);
      void checkKaraf();
    }
  };

  const panelProps = (id: RoutinesArea) => ({
    role: 'tabpanel',
    id: areaPanelId(id),
    'aria-labelledby': areaTabId(id),
    className: `flex-1 min-h-0 flex-col ${area === id ? 'flex' : 'hidden'}`
  });

  const showWtaWarning = area === 'routines' && shouldShowKarafWarningBanner(karafStatus, winthorStartActive) && !launchFeedback?.karafOffline;

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4 overflow-hidden">
      <RoutinesHeader
        appPath={appPath}
        shortcutsCount={mappedPrograms.length}
        winthorStartActive={winthorStartActive}
        karafStatus={karafStatus}
        isCheckingKaraf={isCheckingKaraf}
        hideStatus={showWtaWarning}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        onOpenDelphiBuild={() => setIsDelphiBuildOpen(true)}
        onOpenTour={() => {
          openArea('routines');
          tour.open();
        }}
      />

      <RoutinesAreaTabs
        area={area}
        onChange={openArea}
        info={{
          routines: routines.length ? { text: `${routines.length} ${routines.length === 1 ? 'arquivo' : 'arquivos'}` } : undefined,
          objects: objectsCount ? { text: objectsCount, attention: !objectsCount.startsWith('0 ') } : undefined,
          services: servicesCount === undefined ? undefined : { text: `${servicesCount} para atualizar`, attention: servicesCount > 0 }
        }}
      />

      {showWtaWarning && (
        <KarafWarningBanner karafStatus={karafStatus} isCheckingKaraf={isCheckingKaraf} onNavigateToEnv={onNavigateToEnv} onCheckKaraf={checkKaraf} />
      )}

      {/* Em Rotinas, o detalhe já mostra onde a abertura parou */}
      {area !== 'routines' && launchFeedback && !launchFeedback.success && (
        <LaunchFeedbackBanner
          feedback={launchFeedback}
          onNavigateToEnv={onNavigateToEnv}
          onNavigateToSettings={onNavigateToSettings}
          onLaunchDirect={() => handleLaunchRoutine(launchFeedback.routine, true)}
          onClose={() => setLaunchFeedback(null)}
        />
      )}

      <div {...panelProps('routines')}>
        <RoutinesListArea
          routines={routines}
          appPath={appPath}
          folderState={folderState}
          isLoading={isLoading}
          loadError={loadError}
          runningId={runningId ?? requirements.checkingId}
          launchOf={launchOf}
          onLaunchAction={runLaunchAction}
          onRefresh={() => void refresh()}
          onToggleFavorite={handleToggleFavorite}
          onLaunch={(routine) => void requirements.open(routine)}
          onInspect={(routine) => void inspectRequirements(routine)}
          onOpenCcwModal={(routine, tab = 'download') => setCcwModal({ routine, tab })}
          onNavigateToSettings={onNavigateToSettings}
        />
      </div>
      <div {...panelProps('objects')}>
        {visited.has('objects') && (
          <WtaObjectsArea
            open
            routine={routines.find((r) => /(^|[^0-9])814([^0-9]|$)/.test(r.name))}
            onLaunch={(routine) => void handleLaunchRoutine(routine)}
            onCountChange={setObjectsCount}
          />
        )}
      </div>
      <div {...panelProps('services')}>{visited.has('services') && <Routine801Area open settingsVersion={settingsVersion} onCountChange={setServicesCount} />}</div>

      <Modal open={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} size="xl" title="Atalhos">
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
      </Modal>

      {/* Montado só quando aberto: cada abertura começa limpa (sem a rotina, o erro ou a lista da vez anterior) */}
      {ccwModal && (
        <CcwRoutineModal
          onClose={() => setCcwModal(null)}
          onSuccess={loadRoutines}
          initialRoutineName={ccwModal.routine}
          initialTab={ccwModal.tab}
          appPath={appPath}
          moduleOptions={buildModuleOptions(routines).filter((m) => m !== 'TODOS' && m !== 'Raiz')}
          onNavigateToSettings={onNavigateToSettings}
        />
      )}

      {requirements.prompt && <RoutineRequirementsModal key={requirements.prompt.routine.id} prompt={requirements.prompt} onClose={requirements.close} onLaunch={requirements.launchNow} />}

      <DelphiBuildModal open={isDelphiBuildOpen} onClose={() => setIsDelphiBuildOpen(false)} />

      <OnboardingTour steps={ROUTINES_TOUR_STEPS} isOpen={tour.isOpen} onClose={tour.close} storageKey={ROUTINES_TOUR_STORAGE_KEY} />
    </div>
  );
};
