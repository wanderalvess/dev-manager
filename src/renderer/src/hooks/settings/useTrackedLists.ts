import type {
  AppSettings,
  MonitoredPortConfig,
  TrackedProcessConfig,
  TrackedServiceConfig
} from '../../../../shared/types';
import {
  DEFAULT_PORTS,
  DEFAULT_PROCESSES,
  DEFAULT_SERVICES
} from '../../utils/settingsDefaults';
import { addToList, coercePortFieldValue, removeAtIndex, updateAtIndex } from '../../utils/settingsListEditors';
import type { SetSettings } from './settingsHookTypes';
import { requestConfirm } from '../../components/ui/confirmService';

type ListKey = 'trackedServices' | 'trackedProcesses' | 'monitoredPorts';

/**
 * Editor genérico de uma lista de configuração (adicionar, alterar campo, remover, restaurar o padrão). As três
 * listas da tela (serviços, processos, portas) repetiam exatamente este padrão.
 */
function createListEditor<T>(settings: AppSettings, setSettings: SetSettings, key: ListKey, defaults: T[]) {
  const current = (): T[] => ((settings[key] as T[] | undefined) || defaults);
  const write = (update: (list: T[] | undefined) => T[]) =>
    setSettings((prev) => ({ ...prev, [key]: update(prev[key] as T[] | undefined) }));

  return {
    add: (item: T) => write((list) => addToList(list, defaults, item)),
    update: (index: number, patch: Partial<T>) => write((list) => updateAtIndex(list, defaults, index, patch)),
    remove: (index: number) => write((list) => removeAtIndex(list, defaults, index)),
    count: () => current().length,
    /** Troca a lista inteira pelo padrão. Quem chama decide se pede confirmação antes. */
    reset: () => write(() => defaults)
  };
}

/** Serviços Windows, processos conflitantes e portas monitorados, com a confirmação de "restaurar". */
export function useTrackedLists(settings: AppSettings, setSettings: SetSettings) {
  const services = createListEditor<TrackedServiceConfig>(settings, setSettings, 'trackedServices', DEFAULT_SERVICES);
  const processes = createListEditor<TrackedProcessConfig>(settings, setSettings, 'trackedProcesses', DEFAULT_PROCESSES);
  const ports = createListEditor<MonitoredPortConfig>(settings, setSettings, 'monitoredPorts', DEFAULT_PORTS);

  /** Pede confirmação só quando há algo a perder; a remoção só vale ao salvar. */
  const confirmRemoval = async (count: number, title: string, message: string) =>
    count === 0 || (await requestConfirm({ title, message, confirmLabel: 'Remover', tone: 'danger' }));

  return {
    handleAddService: (name = 'NovoServico', displayName = 'Novo Serviço Windows') =>
      services.add({ name, displayName, enabled: true, autoStop: true, autoStart: false }),
    handleUpdateService: (index: number, field: keyof TrackedServiceConfig, value: unknown) =>
      services.update(index, { [field]: value } as Partial<TrackedServiceConfig>),
    handleRemoveService: services.remove,
    handleResetServices: async () => {
      const count = services.count();
      if (await confirmRemoval(count, 'Limpar a lista de serviços?', `Remover os ${count} serviço(s) monitorado(s) configurado(s)? Só vale depois de clicar em "Salvar alterações".`)) {
        services.reset();
      }
    },

    handleAddProcess: (name = 'processo.exe', displayName = 'Processo em Segundo Plano') =>
      processes.add({ name, displayName, enabled: true, autoKill: true }),
    handleUpdateProcess: (index: number, field: keyof TrackedProcessConfig, value: unknown) =>
      processes.update(index, { [field]: value } as Partial<TrackedProcessConfig>),
    handleRemoveProcess: processes.remove,
    handleResetProcesses: async () => {
      const count = processes.count();
      if (await confirmRemoval(count, 'Limpar a lista de processos?', `Remover os ${count} processo(s) conflitante(s) configurado(s)? Só vale depois de clicar em "Salvar alterações".`)) {
        processes.reset();
      }
    },

    handleAddPort: (port = 8080, label = 'Nova Porta') => ports.add({ port, label, enabled: true }),
    handleUpdatePort: (index: number, field: keyof MonitoredPortConfig, value: unknown) =>
      ports.update(index, { [field]: coercePortFieldValue(field, value) } as Partial<MonitoredPortConfig>),
    handleRemovePort: ports.remove,
    handleResetPorts: async () => {
      const confirmed = await requestConfirm({
        title: 'Restaurar portas padrão?',
        message: 'Restaurar a lista de portas monitoradas para o padrão (:8889, :9195, :8101, :5005, :1521)? Qualquer porta personalizada adicionada será perdida ao salvar.',
        confirmLabel: 'Restaurar',
        tone: 'warning'
      });
      if (confirmed) {
        ports.reset();
      }
    }
  };
}
