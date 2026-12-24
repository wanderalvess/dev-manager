import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { AppSettings } from '../../../../../shared/types';
import type { useTrackedLists } from '../../../hooks/settings/useTrackedLists';
import { getAppPage } from '../../../utils/appPages';
import { DEFAULT_PORTS, DEFAULT_PROCESSES, DEFAULT_SERVICES } from '../../../utils/settingsDefaults';
import { PortsMonitoredCard } from '../ports/PortsMonitoredCard';
import { SETTINGS_BUTTON_CLASS, SETTINGS_CARDS_2, SettingsCard, SettingsEmpty } from '../SettingsCard';
import { SettingsStatus } from '../SettingsControls';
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
      <DebugServiceList
        services={settings.trackedServices || DEFAULT_SERVICES}
        onAdd={() => lists.handleAddService()}
        onClear={() => void lists.handleResetServices()}
        onUpdate={lists.handleUpdateService}
        onRemove={lists.handleRemoveService}
      />

      <div className={SETTINGS_CARDS_2}>
        <DebugProcessList
          processes={settings.trackedProcesses || DEFAULT_PROCESSES}
          onAdd={() => lists.handleAddProcess()}
          onClear={() => void lists.handleResetProcesses()}
          onUpdate={lists.handleUpdateProcess}
          onRemove={lists.handleRemoveProcess}
        />
        <PortsMonitoredCard
          ports={settings.monitoredPorts || DEFAULT_PORTS}
          onReset={() => void lists.handleResetPorts()}
          onAddPort={lists.handleAddPort}
          onUpdatePort={lists.handleUpdatePort}
          onRemovePort={lists.handleRemovePort}
        />
      </div>

      <SettingsCard
        id="field-automation"
        title="Passos da preparação"
        description={`Cada perfil diz o que rodar e em que ordem. Crie, edite e escolha o perfil em ${envLabel}.`}
        actions={
          <button type="button" onClick={() => onNavigate?.('env')} className={SETTINGS_BUTTON_CLASS}>
            Abrir {envLabel}
            <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
          </button>
        }
      >
        {profiles.length === 0 ? (
          <SettingsEmpty>Nenhum perfil ainda.</SettingsEmpty>
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {profiles.map((prof) => {
              const steps = prof.steps?.length || 0;
              return (
                <li key={prof.id} className="flex items-baseline justify-between gap-3 py-2.5 last:pb-0">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-2 text-[13px] font-semibold text-foreground">
                      {prof.name}
                      {prof.id === activeId && <SettingsStatus tone="success">Em uso</SettingsStatus>}
                    </p>
                    {prof.description && <p className="max-w-3xl text-xs text-muted-foreground">{prof.description}</p>}
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{steps === 1 ? '1 passo' : `${steps} passos`}</span>
                </li>
              );
            })}
          </ul>
        )}
      </SettingsCard>
    </div>
  );
};
