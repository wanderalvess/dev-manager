/**
 * Lógica pura extraída de SettingsPage.tsx: edição imutável das listas de
 * configuração (serviços/processos/portas/fontes de log monitorados) e o
 * status do checklist de configuração inicial. Extraída para ser testável
 * sem precisar renderizar o componente.
 */
import type { AppSettings, PathStatusInfo } from '../../../shared/types';

/** Adiciona um item ao final da lista, partindo da lista padrão se `current` estiver vazio/indefinido. */
export function addToList<T>(current: T[] | undefined, defaultList: T[], newItem: T): T[] {
  return [...(current || defaultList), newItem];
}

/** Mescla `patch` no item do índice informado, sem alterar a lista se o índice não existir. */
export function updateAtIndex<T>(current: T[] | undefined, defaultList: T[], index: number, patch: Partial<T>): T[] {
  const list = [...(current || defaultList)];
  if (list[index]) {
    list[index] = { ...list[index], ...patch };
  }
  return list;
}

/** Remove o item do índice informado. Índices fora do intervalo são no-op (comportamento do Array.prototype.splice). */
export function removeAtIndex<T>(current: T[] | undefined, defaultList: T[], index: number): T[] {
  const list = [...(current || defaultList)];
  list.splice(index, 1);
  return list;
}

/**
 * Coage o valor de um campo de porta monitorada: o campo `port` é sempre convertido
 * para inteiro (0 se não for um número válido); os demais campos passam intactos.
 */
export function coercePortFieldValue(field: string, value: unknown): unknown {
  if (field !== 'port') return value;
  const parsed = parseInt(String(value), 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Serviço ou processo: sem nome não há o que gravar; sem nome amigável, vale o próprio nome. */
function namedRows<T extends { name: string; displayName: string }>(rows: T[]): T[] {
  return rows.filter((row) => row.name.trim()).map((row) => (row.displayName.trim() ? row : { ...row, displayName: row.name }));
}

/**
 * Tira do que vai ser salvo as linhas que ficaram sem nome (ou sem porta) depois de "Adicionar". Só mexe nas listas
 * editadas em relação a `saved`.
 */
export function dropUnnamedRows(draft: AppSettings, saved: AppSettings): AppSettings {
  const edited = (key: 'trackedServices' | 'trackedProcesses' | 'monitoredPorts') =>
    JSON.stringify(draft[key]) !== JSON.stringify(saved[key]);
  return {
    ...draft,
    ...(draft.trackedServices && edited('trackedServices') && { trackedServices: namedRows(draft.trackedServices) }),
    ...(draft.trackedProcesses && edited('trackedProcesses') && { trackedProcesses: namedRows(draft.trackedProcesses) }),
    ...(draft.monitoredPorts &&
      edited('monitoredPorts') && {
        monitoredPorts: draft.monitoredPorts
          .filter((row) => row.port > 0)
          .map((row) => (row.label.trim() ? row : { ...row, label: `Porta ${row.port}` }))
      })
  };
}

export interface SetupChecklistItemStatus {
  id: 'dirs' | 'karaf-path' | 'ide' | 'karaf-creds' | 'database';
  label: string;
  done: boolean;
}

type SetupChecklistSettings = Partial<
  Pick<
    AppSettings,
    'karafUser' | 'karafPass' | 'hasKarafPass' | 'databaseConnections' | 'karafEnvironment' | 'karafDockerContainer' | 'activeEnvironment'
  >
>;

/** Deriva o status (feito/pendente) de cada item do checklist de configuração inicial. */
export function computeSetupChecklistStatus(
  settings: SetupChecklistSettings,
  pathStatuses: Record<string, PathStatusInfo>
): SetupChecklistItemStatus[] {
  // Karaf em container não tem pasta no disco: o que identifica a instalação é o container ou o ambiente ativo
  const inDocker = settings.karafEnvironment === 'docker';
  return [
    {
      id: 'dirs',
      label: 'Diretório de Repositórios',
      done: Boolean(pathStatuses.projectsPath?.exists)
    },
    {
      id: 'karaf-path',
      label: inDocker ? 'Container do Karaf' : 'Diretório do Karaf',
      done: inDocker
        ? Boolean(settings.karafDockerContainer?.trim() || settings.activeEnvironment?.trim())
        : Boolean(pathStatuses.karafPath?.exists)
    },
    {
      id: 'ide',
      label: 'Editor de código',
      done: Boolean(pathStatuses.intellijPath?.exists)
    },
    {
      id: 'karaf-creds',
      label: 'Credenciais do Karaf',
      done: Boolean(settings.karafUser?.trim() && (settings.karafPass?.trim() || settings.hasKarafPass))
    },
    {
      id: 'database',
      label: 'Conexão de Banco de Dados',
      done: Boolean(settings.databaseConnections && settings.databaseConnections.length > 0)
    }
  ];
}

export interface LauncherRow {
  ext: string;
  path: string;
}

/** `exe` e `.exe` viram `.EXE`; vazio vira vazio. */
function normalizeLauncherExt(ext: string): string {
  const trimmed = ext.trim();
  if (!trimmed) return '';
  return trimmed.startsWith('.') ? trimmed.toUpperCase() : `.${trimmed.toUpperCase()}`;
}

/** Linhas do editor do launcher de rotinas para o mapa extensão -> executável salvo nas configurações. */
export function launcherRowsToMap(rows: LauncherRow[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const row of rows) {
    const key = normalizeLauncherExt(row.ext);
    if (key) map[key] = row.path.trim();
  }
  return map;
}

export function launcherMapToRows(map: Record<string, string> | undefined): LauncherRow[] {
  return Object.entries(map || {}).map(([ext, path]) => ({ ext, path }));
}

/** Mapa já no formato que a tela produz (extensão em maiúsculas, com ponto, caminho sem espaços nas pontas). */
export function normalizeLauncherMap(map: Record<string, string>): Record<string, string> {
  return launcherRowsToMap(launcherMapToRows(map));
}

/** Insere o item na lista ou, se já existir um com o mesmo `id`, substitui no lugar. */
export function upsertById<T extends { id: string }>(list: T[] | undefined, item: T): T[] {
  const existing = list || [];
  const index = existing.findIndex((entry) => entry.id === item.id);
  if (index < 0) return [...existing, item];
  const updated = [...existing];
  updated[index] = item;
  return updated;
}
