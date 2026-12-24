import type { GitTaskWarning } from '../../../shared/types';

export interface GitTaskSearchOutcome {
  warnings: GitTaskWarning[];
  /** A busca inteira falhou, antes de consultar as fontes. */
  error?: string;
}

export interface GitTaskSearchNotice {
  text: string;
  failed: boolean;
  /** Seção das Configurações que resolve, quando o problema é cadastro ou token. */
  settingsTab?: 'tokens' | 'azure';
}

const SOURCES = {
  jira: { name: 'Jira', settingsTab: 'tokens' },
  azure: { name: 'Azure DevOps', settingsTab: 'azure' }
} as const;

/**
 * O que dizer embaixo da busca de tarefas. Fonte sem cadastro só interessa a quem não achou nada. `azureRepo`: o
 * repositório é do Azure DevOps, então ele também foi consultado, mesmo sem Jira.
 */
export function describeTaskSearch(outcome: GitTaskSearchOutcome | null, found: number, azureRepo = false): GitTaskSearchNotice[] {
  if (!outcome) return [];
  if (outcome.error) return [{ text: `Não consegui buscar as tarefas: ${outcome.error}`, failed: true }];

  const failures = outcome.warnings
    .filter((w) => w.kind === 'failed')
    .map((w): GitTaskSearchNotice => {
      const { name, settingsTab } = SOURCES[w.source];
      return { text: `Não consegui consultar o ${name}: ${w.message || 'erro desconhecido'}.`, failed: true, settingsTab };
    });
  if (found > 0) return failures;

  const missing = outcome.warnings
    .filter((w) => w.kind === 'not-configured')
    .map((w): GitTaskSearchNotice => ({ text: `${SOURCES[w.source].name} não configurado.`, failed: false, settingsTab: SOURCES[w.source].settingsTab }));
  const isMissing = (tab: GitTaskSearchNotice['settingsTab']) => missing.some((m) => m.settingsTab === tab);
  const nothing: GitTaskSearchNotice[] = [];
  if (failures.length === 0) {
    if (!isMissing('tokens')) nothing.push({ text: 'Nenhuma tarefa encontrada.', failed: false });
    else if (azureRepo && !isMissing('azure')) nothing.push({ text: 'Nenhuma tarefa encontrada no Azure DevOps.', failed: false });
  }
  return [...nothing, ...failures, ...missing];
}
