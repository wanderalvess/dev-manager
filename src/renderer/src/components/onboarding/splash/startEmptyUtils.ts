// Tela de início sem Jira: o que mostrar nos cartões quando ainda não há dado (repositórios a retomar e o que automatizar).
import type { GitProjectInfo } from '../../../../../shared/types';
import { USAGE_BASELINE_DEFINITIONS } from '../../../../../shared/usageBaselines';

export interface ResumeRepo {
  name: string;
  path: string;
  branch: string;
  /** Arquivos alterados e ainda não commitados */
  changes: number;
}

/**
 * Repositórios com trabalho pela metade: os que têm alterações não commitadas, do mais mexido para o menos.
 * `counts` vem da contagem sob demanda (caminho → alterações); sem ela vale a contagem que veio com o projeto.
 */
export function resumeRepos(projects: readonly GitProjectInfo[] | null, counts: Readonly<Record<string, number>> | null, limit = 3): ResumeRepo[] {
  return (projects ?? [])
    .map((p) => ({ name: p.name, path: p.path, branch: p.currentBranch, changes: counts?.[p.path] ?? p.uncommittedCount ?? 0 }))
    .filter((r) => r.changes > 0)
    .sort((a, b) => b.changes - a.changes || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export const changesLabel = (n: number): string => (n === 1 ? '1 alteração' : `${n} alterações`);

export interface AutomationSuggestion {
  key: string;
  tab: string;
  title: string;
  /** Minutos que a tarefa leva à mão, pelo padrão do Hub: é estimativa, não medição */
  minutes: number;
}

// As automações que mais poupam no dia a dia de quem está começando, cada uma com a aba onde roda
const SUGGESTED: ReadonlyArray<{ key: string; tab: string; title: string }> = [
  { key: 'environment/pipeline-run', tab: 'env', title: 'Subir o ambiente com um clique' },
  { key: 'deploy/run-profile', tab: 'deploy', title: 'Fazer o deploy por perfil' },
  { key: 'database/backup-run', tab: 'database', title: 'Fazer o backup de um schema' }
];

/** O que automatizar primeiro, para o cartão da semana quando ainda não há uso contado. Módulos desligados ficam de fora. */
export function automationSuggestions(disabledModules: readonly string[]): AutomationSuggestion[] {
  return SUGGESTED.filter((s) => !disabledModules.includes(s.tab)).flatMap((s) => {
    const baseline = USAGE_BASELINE_DEFINITIONS.find((d) => d.key === s.key);
    return baseline ? [{ ...s, minutes: baseline.defaultMinutes }] : [];
  });
}

/** O convite para ligar o Jira aparece só para quem não o dispensou. */
export const JIRA_INVITE_DISMISSED_KEY = 'devManager:start:jiraInviteDismissed';
