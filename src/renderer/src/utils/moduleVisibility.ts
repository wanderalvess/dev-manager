import { Star } from 'lucide-react';
import { getEnabledModuleIds, isAppModuleId, isModuleEnabled, normalizeDisabledModules } from '../../../shared/appModules';
import { isFocusModule, type UserRole } from '../../../shared/userRole';
import type { NavThemeGroup } from '../components/header/headerNavConfig';
import type { TourStep } from '../components/onboarding/tourSteps';

/** Grupos da navegação só com as páginas ligadas; grupo que fica vazio some do Header. */
export function filterNavGroups(groups: NavThemeGroup[], disabledModules: readonly string[]): NavThemeGroup[] {
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => isModuleEnabled(item.id, disabledModules)) }))
    .filter((group) => group.items.length > 0);
}

/**
 * Tira os favoritos dos grupos de origem e junta num grupo "Favoritos" no topo (cada página aparece uma vez só).
 * Recebe os grupos já filtrados: favorito desligado não aparece.
 */
export function applyFavoritesToNavGroups(groups: NavThemeGroup[], favorites: readonly string[]): NavThemeGroup[] {
  const items = groups.flatMap((group) => group.items).filter((item) => favorites.includes(item.id));
  if (items.length === 0) return groups;
  const rest = groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !favorites.includes(item.id)) }))
    .filter((group) => group.items.length > 0);
  return [{ id: 'favorites', title: 'Favoritos', shortTitle: 'Favoritos', compactTitle: 'Favoritos', icon: Star, items }, ...rest];
}

/**
 * Aba para onde ir quando a atual foi desligada: a primeira página ligada, na ordem da navegação.
 * Devolve a própria aba quando ela continua disponível.
 */
export function resolveFallbackTab(activeTab: string, disabledModules: readonly string[]): string {
  if (isModuleEnabled(activeTab, disabledModules)) return activeTab;
  return getEnabledModuleIds(disabledModules)[0] ?? 'help';
}

/** Passos do tour global que apontam para um grupo do menu lateral que sumiu (`nav-<grupo>`) não têm onde ancorar. */
export function filterTourSteps(steps: TourStep[], visibleGroups: NavThemeGroup[]): TourStep[] {
  const visible = new Set(visibleGroups.map((group) => `nav-${group.id}`));
  // `nav-integrations` não é um grupo de módulos: fica sempre no menu lateral.
  return steps.filter(
    (step) => !step.target?.startsWith('nav-') || step.target === 'nav-integrations' || visible.has(step.target)
  );
}

/** Abas visitadas que continuam montadas: página desligada desmonta (para polling e tour de página). */
export function filterMountedTabs(visitedTabs: Set<string>, disabledModules: readonly string[]): Set<string> {
  if (disabledModules.length === 0) return visitedTabs;
  return new Set([...visitedTabs].filter((tab) => isModuleEnabled(tab, disabledModules)));
}

/** Liga/desliga uma página; desligar a última página ligada é ignorado (sempre sobra uma). */
export function toggleModule(disabledModules: readonly string[], id: string, enabled: boolean): string[] {
  if (enabled) return disabledModules.filter((d) => d !== id);
  const enabledIds = getEnabledModuleIds(disabledModules);
  if (!isAppModuleId(id) || !enabledIds.includes(id) || enabledIds.length === 1) return [...disabledModules];
  return normalizeDisabledModules([...disabledModules, id]);
}

/**
 * Destaca e sobe os módulos do papel escolhido (issue #15). Só reordena e marca: nenhum módulo some, e a
 * ordem relativa do resto é mantida. O grupo Qualidade sobe inteiro, mas guarda a ordem das próprias telas,
 * que segue o caminho do teste (issue, evidência, publicação). Sem papel, ou com "ambos", devolve os grupos como vieram.
 */
export function applyRoleToNavGroups(groups: NavThemeGroup[], role: UserRole | undefined): NavThemeGroup[] {
  if (!role || role === 'both') return groups;
  const marked = groups.map((group) => ({
    ...group,
    items: group.items.map((item) => (isFocusModule(role, item.id) ? { ...item, recommended: true } : item))
  }));
  const byFocusFirst = <T,>(list: T[], isFocus: (x: T) => boolean): T[] => [
    ...list.filter(isFocus),
    ...list.filter((x) => !isFocus(x))
  ];
  return byFocusFirst(
    marked.map((group) => (group.id === 'qa' ? group : { ...group, items: byFocusFirst(group.items, (item) => !!item.recommended) })),
    (group) => group.items.some((item) => item.recommended)
  );
}
