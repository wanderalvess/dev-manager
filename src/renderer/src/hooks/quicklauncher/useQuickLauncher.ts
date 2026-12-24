import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import type { GitProjectInfo, RoutineItem } from '../../../../shared/types';
import { isModuleEnabled } from '../../../../shared/appModules';
import { showToast } from '../../components/ToastHost';
import { buildQuickLauncherItems } from '../../utils/quickLauncherItems';
import type { QuickLauncherItem } from '../../utils/quickLauncherActions';

interface UseQuickLauncherParams {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: string) => void;
  disabledModules: readonly string[];
  projects: GitProjectInfo[];
  onRefreshAll: () => void;
}

const launchRoutine = async (fullPath: string) => window.electronAPI?.launchRoutine(fullPath);
const showLaunchError = (message: string) => showToast(message, 'error');

export function useQuickLauncher({
  isOpen,
  onClose,
  onNavigate,
  disabledModules,
  projects,
  onRefreshAll
}: UseQuickLauncherParams) {
  const [search, setSearchText] = useState<string>('');
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [rawIndex, setSelectedIndex] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Cada texto novo é outra lista, mesmo com a mesma quantidade de itens: volta para o primeiro
  const setSearch = useCallback((value: string) => {
    setSearchText(value);
    setSelectedIndex(0);
  }, []);

  // Carregar rotinas Delphi (não varre o disco com o Catálogo de Rotinas desligado)
  const routinesEnabled = isModuleEnabled('routines', disabledModules);
  useEffect(() => {
    if (!isOpen || !window.electronAPI) return;
    if (routinesEnabled) {
      window.electronAPI
        .listRoutines()
        .then((data) => setRoutines(data || []))
        .catch(() => showToast('Não foi possível listar as rotinas. A busca mostra só telas e repositórios.', 'error'));
    } else {
      setRoutines([]);
    }
    setSearch('');
    // Aguarda o modal montar antes de focar o campo de busca.
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  }, [isOpen, routinesEnabled, setSearch]);

  // Lista agregada e filtrada de itens
  const filteredItems = useMemo<QuickLauncherItem[]>(
    () =>
      buildQuickLauncherItems({
        search,
        routines,
        projects,
        onNavigate,
        onRefreshAll,
        onClose,
        launchRoutine,
        onLaunchError: showLaunchError,
        disabledModules
      }),
    [search, routines, projects, onNavigate, onRefreshAll, onClose, disabledModules]
  );

  // As rotinas chegam depois de abrir: a seleção nunca aponta para fora da lista
  const selectedIndex = Math.min(rawIndex, Math.max(filteredItems.length - 1, 0));

  // Rolar item selecionado para a visão
  useEffect(() => {
    listRef.current?.children[selectedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex, search]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const last = filteredItems.length - 1;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(selectedIndex < last ? selectedIndex + 1 : 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(selectedIndex > 0 ? selectedIndex - 1 : Math.max(last, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void filteredItems[selectedIndex]?.onSelect();
    }
    // Esc é tratado pelo Modal
  };

  return {
    search,
    setSearch,
    selectedIndex,
    setSelectedIndex,
    filteredItems,
    inputRef,
    listRef,
    handleKeyDown
  };
}
