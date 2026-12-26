import React from 'react';
import { Modal } from './ui/Modal';
import { GitProjectInfo } from '../../../shared/types';
import { useQuickLauncher } from '../hooks/quicklauncher/useQuickLauncher';
import { useQuickLauncherRoutine } from '../hooks/quicklauncher/useQuickLauncherRoutine';
import { RoutineRequirementsModal } from './routines/RoutineRequirementsModal';
import { QuickLauncherSearchBar } from './quicklauncher/QuickLauncherSearchBar';
import { QuickLauncherList } from './quicklauncher/QuickLauncherList';
import { QuickLauncherFooter } from './quicklauncher/QuickLauncherFooter';

interface QuickLauncherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: string) => void;
  /** Módulos desligados nas Configurações: somem da busca, junto com rotinas/repositórios deles. */
  disabledModules: readonly string[];
  projects: GitProjectInfo[];
  onRefreshAll: () => void;
}

export const QuickLauncherModal: React.FC<QuickLauncherModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  disabledModules,
  projects,
  onRefreshAll
}) => {
  const { requirements, openRoutine } = useQuickLauncherRoutine();
  const {
    search,
    setSearch,
    selectedIndex,
    setSelectedIndex,
    filteredItems,
    inputRef,
    listRef,
    handleKeyDown
  } = useQuickLauncher({ isOpen, onClose, onNavigate, disabledModules, projects, onRefreshAll, openRoutine });

  return (
    <>
      <Modal
        open={isOpen}
        onClose={onClose}
        bare
        placement="top"
        ariaLabel="Busca rápida"
        panelClassName="bg-card border border-border rounded-xl shadow-lg w-full max-w-2xl overflow-hidden flex flex-col max-h-[75vh]"
      >
        <QuickLauncherSearchBar
          search={search}
          onSearchChange={setSearch}
          onKeyDown={handleKeyDown}
          inputRef={inputRef}
          activeIndex={filteredItems.length > 0 ? selectedIndex : null}
        />
        <QuickLauncherList
          items={filteredItems}
          selectedIndex={selectedIndex}
          search={search}
          listRef={listRef}
          onHover={setSelectedIndex}
        />
        <QuickLauncherFooter resultCount={filteredItems.length} />
      </Modal>
      {requirements.prompt && (
        <RoutineRequirementsModal
          key={requirements.prompt.routine.id}
          prompt={requirements.prompt}
          onClose={requirements.close}
          onLaunch={requirements.launchNow}
        />
      )}
    </>
  );
};
