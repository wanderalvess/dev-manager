import type { AppSettings } from '../../../shared/types';
import type { SettingsTab } from '../components/settings/settingsSections';
import { backupToolsSummary } from './backupTools';

/** Última parte de um caminho do Windows ou Linux, para caber numa linha. */
function lastSegment(path: string | undefined): string {
  const parts = (path ?? '').trim().split(/[\\/]+/).filter(Boolean);
  return parts[parts.length - 1] ?? '';
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/**
 * Resumo de uma linha de cada seção para a Visão geral, calculado só com o que já está nas configurações
 * (sem ir ao disco). String vazia = nada a mostrar.
 */
export function buildSectionSummaries(settings: Partial<AppSettings>, totalModules: number): Partial<Record<SettingsTab, string>> {
  const providers = settings.llmProviders ?? [];
  const activeProvider = providers.find((p) => p.id === settings.activeLlmProviderId);
  const debugLists = [
    [settings.trackedServices, 'serviço', 'serviços'],
    [settings.trackedProcesses, 'processo', 'processos'],
    [settings.monitoredPorts, 'porta vigiada', 'portas vigiadas']
  ] as const;
  const disabled = (settings.disabledModules ?? []).length;
  return {
    dirs: lastSegment(settings.projectsPath),
    karaf: settings.karafEnvironment === 'docker' ? 'em container' : lastSegment(settings.karafPath),
    routines: settings.winthorStartEnabled ? 'WTA ligado' : lastSegment(settings.appPath),
    tokens: (['jira', 'confluence', 'zephyr'] as const)
      .filter((k) => settings.integrationCredentials?.[k]?.hasToken || settings.integrationCredentials?.[k]?.token)
      .map((k) => k[0].toUpperCase() + k.slice(1))
      .join(' · '),
    azure: settings.hasAzureDevOpsToken || settings.azureDevOpsToken ? 'token salvo' : '',
    backup: backupToolsSummary(settings),
    ai: activeProvider ? `em uso: ${activeProvider.name}` : providers.length ? plural(providers.length, 'motor', 'motores') : '',
    quality: lastSegment(settings.tautProjectPath),
    debug: debugLists
      .filter(([list]) => list?.length)
      .map(([list, one, many]) => plural(list!.length, one, many))
      .join(' · '),
    integration: (settings.integrationLayers ?? []).length ? plural(settings.integrationLayers!.length, 'camada', 'camadas') : '',
    appearance: `${totalModules - disabled}/${totalModules} módulos`,
    usage: settings.usageMetricsEnabled === false ? 'contagem desligada' : 'contagem ligada'
  };
}
