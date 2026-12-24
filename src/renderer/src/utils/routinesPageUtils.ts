import { KarafWtaStatusResult, MappedProgram, RoutineItem, RoutineLaunchResult } from '../../../shared/types';

export const DEFAULT_WTA_URL = 'http://localhost:8889';

/** Rotina que existe no Azure DevOps: PCSIS<código> ou o PDV (PCINF2030), com ou sem extensão. */
export function isAzureRoutineName(name: string): boolean {
  return /^(pcsis\d{1,5}|pcinf2030(mg)?)(\.[a-z0-9]+)?$/i.test((name || '').trim());
}

export type CcwInitialTab = 'download' | 'azure' | 'file' | 'catalog' | 'rollback' | 'batch';

export interface LaunchFeedback {
  id: string;
  routine: RoutineItem;
  success: boolean;
  message: string;
  karafOffline?: boolean;
  authFailed?: boolean;
  winthorStartOffline?: boolean;
  /** Código do erro do main (ex.: PACKAGE_NEEDS_WINTHOR_START), para esconder ações que não resolvem. */
  error?: string;
  outcome?: RoutineLaunchResult['outcome'];
  elapsedMs?: number;
  fallbackDirect?: boolean;
}

/** Pacote .PC sem .EXE ao lado só abre pelo menu do WinThor: "abrir direto" falharia de novo. */
export function canLaunchDirect(feedback: Pick<LaunchFeedback, 'error'>): boolean {
  return feedback.error !== 'PACKAGE_NEEDS_WINTHOR_START';
}

export function buildModuleOptions(routines: RoutineItem[]): string[] {
  return ['TODOS', ...Array.from(new Set(routines.map((r) => r.module)))];
}

export function filterRoutines(
  routines: RoutineItem[],
  searchTerm: string,
  selectedModule: string
): RoutineItem[] {
  const term = searchTerm.toLowerCase();
  return routines.filter((r) => {
    const matchesSearch = r.name.toLowerCase().includes(term) || r.module.toLowerCase().includes(term);
    const matchesModule = selectedModule === 'TODOS' || r.module === selectedModule;
    return matchesSearch && matchesModule;
  });
}

export function splitFavorites(routines: RoutineItem[]): {
  favoriteRoutines: RoutineItem[];
  otherRoutines: RoutineItem[];
} {
  return {
    favoriteRoutines: routines.filter((r) => r.isFavorite),
    otherRoutines: routines.filter((r) => !r.isFavorite)
  };
}

export function toggleRoutineFavorite(routines: RoutineItem[], id: string): RoutineItem[] {
  return routines.map((r) => (r.id === id ? { ...r, isFavorite: !r.isFavorite } : r));
}

export function renameMappedProgram(programs: MappedProgram[], id: string, name: string): MappedProgram[] {
  return programs.map((p) => (p.id === id ? { ...p, name } : p));
}

export function buildMappedProgramFromPath(picked: string, now: number = Date.now()): MappedProgram {
  const baseName = picked.split(/[\\/]/).pop() || picked;
  const name = baseName.replace(/\.[^.]+$/, '');
  return { id: `mp-${now}`, name, fullPath: picked };
}

export function getRoutineExtension(name: string): string {
  return name.split('.').pop()?.toUpperCase() || '';
}

export function getLaunchFeedbackTitle(feedback: Pick<LaunchFeedback, 'id' | 'karafOffline' | 'authFailed'>): string {
  if (feedback.karafOffline) {
    return `Erro de Autenticação: WTA não está respondendo (${feedback.id})`;
  }
  if (feedback.authFailed) {
    return `Falha de Autenticação no WTA (${feedback.id})`;
  }
  return `Falha ao abrir rotina (${feedback.id})`;
}

export function buildKarafOfflineStatus(
  prev: KarafWtaStatusResult | null,
  message?: string
): KarafWtaStatusResult {
  return {
    ...(prev?.winthorStart ? { winthorStart: prev.winthorStart } : {}),
    online: false,
    wtaUrl: prev?.wtaUrl || DEFAULT_WTA_URL,
    message: message || 'O WTA não está respondendo.'
  };
}
