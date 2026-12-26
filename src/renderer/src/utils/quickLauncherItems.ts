import { Grid, GitBranch } from 'lucide-react';
import type { GitProjectInfo, RoutineItem, RoutineLaunchResult } from '../../../shared/types';
import { isModuleEnabled } from '../../../shared/appModules';
import { fuzzyMatch, fuzzyMatchBest } from './fuzzyMatch';
import { requestGitRepo } from './gitDeepLink';
import {
  buildQuickLauncherActions,
  type QuickLauncherActionHandlers,
  type QuickLauncherItem
} from './quickLauncherActions';

export interface BuildQuickLauncherItemsParams extends QuickLauncherActionHandlers {
  search: string;
  routines: RoutineItem[];
  projects: GitProjectInfo[];
  /** Confere o banco e abre a rotina. Injetado para manter esta função livre de acesso direto a window/IPC. */
  openRoutine: (routine: RoutineItem) => void;
}

interface LaunchDeps {
  launchRoutine: (fullPath: string) => Promise<RoutineLaunchResult | undefined>;
  /** Mostra por que a rotina não abriu, ou que ela parou num aviso; sem isso a busca fecharia em silêncio. */
  onLaunchError: (message: string) => void;
}

/** Um termo de busca pesa um pouco menos que o mesmo casamento no nome da tela. */
const KEYWORD_PENALTY = 50;

/** Nos termos de busca só vale trecho seguido: letras soltas em tantos termos trariam telas sem relação. */
const keywordScore = (query: string, keywords: string[] = []): number =>
  Math.max(0, ...keywords.filter((k) => k.toLowerCase().includes(query)).map((k) => fuzzyMatch(query, k).score - KEYWORD_PENALTY));

/** Aplica fuzzy match (título + subtítulo, mais os termos de busca) e retorna o item enriquecido, ou null se não casar. */
export function applyQuickLauncherMatch(
  query: string,
  item: QuickLauncherItem
): QuickLauncherItem | null {
  if (!query) return item;
  const best = fuzzyMatchBest(query, [item.title, item.subtitle ?? '']);
  const score = Math.max(best.score, keywordScore(query, item.keywords));
  if (score <= 0) return null;
  return {
    ...item,
    score,
    titleMatchIndices: best.fieldIndex === 0 && best.score === score ? best.matchedIndices : undefined
  };
}

/** Abre a rotina e avisa a falha, venha ela como resposta (o caso comum) ou como exceção. Devolve se o pedido foi aceito. */
export async function launchAndReport(routine: RoutineItem, { launchRoutine, onLaunchError }: LaunchDeps): Promise<boolean> {
  const fail = (reason?: string) => onLaunchError(`A rotina ${routine.id} não abriu. ${reason || 'Tente pela tela Rotinas.'}`);
  try {
    const result = await launchRoutine(routine.fullPath);
    if (result && !result.success) fail(result.message);
    // O pedido deu certo, mas a rotina parou num aviso ou não teve a janela confirmada
    else if (result?.message && (result.outcome?.kind === 'notice' || result.outcome?.kind === 'loaded')) onLaunchError(result.message);
    return result?.success ?? false;
  } catch (err) {
    fail(err instanceof Error ? err.message : undefined);
    return false;
  }
}

/** Monta, filtra e ordena (ações → rotinas → repositórios; por score quando há busca). */
export function buildQuickLauncherItems(params: BuildQuickLauncherItemsParams): QuickLauncherItem[] {
  const { search, routines, projects, openRoutine, onNavigate, onClose, disabledModules } = params;
  const q = search.trim().toLowerCase();
  const items: QuickLauncherItem[] = [];
  const push = (item: QuickLauncherItem) => {
    const matched = applyQuickLauncherMatch(q, item);
    if (matched) items.push(matched);
  };

  buildQuickLauncherActions(params).forEach(push);

  const visibleRoutines = isModuleEnabled('routines', disabledModules) ? routines : [];
  const visibleProjects = isModuleEnabled('git', disabledModules) ? projects : [];

  visibleRoutines.forEach((r) =>
    push({
      id: `rt-${r.id}`,
      category: 'routine',
      title: `Rotina ${r.name}`,
      subtitle: `Módulo ${r.module} • ${r.sizeMb} • ${r.id}`,
      badge: r.id,
      icon: Grid,
      isFavorite: r.isFavorite,
      onSelect: () => {
        onClose();
        openRoutine(r);
      }
    })
  );

  visibleProjects.forEach((p) =>
    push({
      id: `repo-${p.path}`,
      category: 'repo',
      title: `Repositório ${p.name}`,
      subtitle: `Branch: ${p.currentBranch}${p.uncommittedCount ? ` (${p.uncommittedCount} ${p.uncommittedCount === 1 ? 'alteração' : 'alterações'})` : ''}`,
      badge: 'Git',
      icon: GitBranch,
      onSelect: () => {
        requestGitRepo(p.path);
        onNavigate('git');
        onClose();
      }
    })
  );

  // Só reordena com busca ativa; sem busca mantém a ordem de composição.
  if (q) {
    items.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  }

  return items;
}
