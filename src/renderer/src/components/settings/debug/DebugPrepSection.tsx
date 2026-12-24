import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import type { useTrackedLists } from '../../../hooks/settings/useTrackedLists';
import { getAppPage } from '../../../utils/appPages';
import { DEFAULT_PORTS, DEFAULT_PROCESSES, DEFAULT_SERVICES } from '../../../utils/settingsDefaults';
import { PortsMonitoredCard } from '../ports/PortsMonitoredCard';
import { SETTINGS_BUTTON_CLASS, SettingsCard, SettingsEmpty } from '../SettingsCard';
import { DebugProcessList, DebugServiceList } from './DebugTrackedLists';

interface DebugPrepSectionProps {
  settings: AppSettings;
  lists: ReturnType<typeof useTrackedLists>;
  onNavigate?: (page: string) => void;
}

/**
 * O que o Hub acompanha no ambiente: serviços, processos e portas. Os passos da preparação são escolhidos em
 * Ambiente Dev; aqui os perfis só aparecem para consulta.
 */
export const DebugPrepSection: React.FC<DebugPrepSectionProps> = ({ settings, lists, onNavigate }) => {
  const profiles = settings.automationProfiles || [];
  const activeId = settings.activeProfileId || profiles[0]?.id;
  const envLabel = getAppPage('env').label;

  return (
    <div className="space-y-4">
      <SettingsCard title="Serviços e processos" description={`Os que ${envLabel} acompanha e que o Hub libera antes do debug.`}>
        <DebugServiceList
          services={settings.trackedServices || DEFAULT_SERVICES}
          onAdd={() => lists.handleAddService()}
          onClear={() => void lists.handleResetServices()}
          onUpdate={lists.handleUpdateService}
          onRemove={lists.handleRemoveService}
        />
        <div className="border-t border-border pt-4">
          <DebugProcessList
            processes={settings.trackedProcesses || DEFAULT_PROCESSES}
            onAdd={() => lists.handleAddProcess()}
            onClear={() => void lists.handleResetProcesses()}
            onUpdate={lists.handleUpdateProcess}
            onRemove={lists.handleRemoveProcess}
          />
        </div>
      </SettingsCard>

      <PortsMonitoredCard
        ports={settings.monitoredPorts || DEFAULT_PORTS}
        onReset={() => void lists.handleResetPorts()}
        onAddPort={lists.handleAddPort}
        onUpdatePort={lists.handleUpdatePort}
        onRemovePort={lists.handleRemovePort}
      />

      <SettingsCard
        id="field-automation"
        title="Passos da preparação"
        description={`Cada perfil diz o que rodar e em que ordem. Crie, edite e escolha o perfil em ${envLabel}.`}
        actions={
          <button type="button" onClick={() => onNavigate?.('env')} className={SETTINGS_BUTTON_CLASS}>
            Abrir {envLabel}
          </button>
        }
      >
        {profiles.length === 0 ? (
          <SettingsEmpty>Nenhum perfil ainda.</SettingsEmpty>
        ) : (
          <ul className="divide-y divide-border">
            {profiles.map((prof) => {
              const steps = prof.steps?.length || 0;
              return (
                <li key={prof.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-foreground truncate">{prof.name}</span>
                    {prof.description && <span className="block text-xs text-muted-foreground truncate">{prof.description}</span>}
                  </span>
                  <span className="text-xs text-muted-foreground">{steps === 1 ? '1 passo' : `${steps} passos`}</span>
                  {prof.id === activeId && (
                    <span className="text-xs font-semibold rounded-full bg-accent px-2 py-0.5 text-accent-foreground">em uso</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </SettingsCard>
    </div>
  );
};
