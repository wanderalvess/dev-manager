import React from 'react';
import { AppSettings } from '../../../../../shared/types';
import { useIntegrationConfig } from '../../../hooks/settings/useIntegrationConfig';
import { IntegrationLayersEditor } from '../integration/IntegrationLayersEditor';
import { IntegrationFlowsEditor } from '../integration/IntegrationFlowsEditor';
import { IntegrationEssentialsCard } from '../integration/IntegrationEssentialsCard';
import { hubDefaultsFrom } from '../../../../../shared/integrationInheritance';
import { countConfiguredLayers } from '../../../utils/integrationSettingsUtils';
import { SettingsDisclosure } from '../SettingsCard';

interface IntegrationTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  onNavigate?: (page: string) => void;
}

/**
 * Aba "Integração ponta a ponta" (decisão 0003). Em cima, o essencial: a conexão Oracle que o Monitor do WSH lê.
 * Recolhidos, os opcionais: as camadas (só o pré-voo usa) e os fluxos com o PDVSync (só o Rastrear lote usa).
 */
export const IntegrationTab: React.FC<IntegrationTabProps> = ({ settings, setSettings, onNavigate }) => {
  const config = useIntegrationConfig(settings, setSettings);
  const winthor = config.layers.find((layer) => layer.layer === 'winthor');
  const flowCount = config.flows.length;
  return (
    <div className="space-y-4" id="field-integration">
      <IntegrationEssentialsCard
        connections={settings.databaseConnections || []}
        connectionId={winthor?.dbConnectionId}
        onChange={(dbConnectionId) => config.updateLayer('winthor', { dbConnectionId })}
        pdvConnectionId={config.layers.find((layer) => layer.layer === 'pdv')?.dbConnectionId}
        onPdvChange={(dbConnectionId) => config.updateLayer('pdv', { dbConnectionId })}
        onOpenPage={() => onNavigate?.('integration-trace')}
      />

      <SettingsDisclosure
        id="field-integrationLayers"
        title="Pré-voo das camadas"
        description="Confere se WinThor, WSH, CH e PDV estão de pé antes de um teste: serviço, processo, porta, health, login e log."
        summary={`${countConfiguredLayers(config.layers)} de ${config.layers.length} configuradas`}
      >
        <IntegrationLayersEditor
          layers={config.layers}
          services={settings.trackedServices || []}
          processes={settings.trackedProcesses || []}
          ports={settings.monitoredPorts || []}
          logSources={settings.realtimeLogSources || []}
          defaults={hubDefaultsFrom(settings)}
          onPatchLayer={config.updateLayer}
          onPatchLayerAuth={config.updateLayerAuth}
          onPatchLayerPdvSync={config.updateLayerPdvSync}
          onBrowseLog={(layer) => void config.browseLayerLog(layer)}
        />
      </SettingsDisclosure>

      <SettingsDisclosure
        id="field-integrationFlows"
        title="Rastrear lote pelo PDVSync"
        description="Segue um lote pelo número no PDVSync e no banco do PDV. Precisa de um fluxo e do login do PDVSync na camada CH."
        summary={flowCount === 1 ? '1 fluxo' : `${flowCount} fluxos`}
      >
        <IntegrationFlowsEditor
          flows={config.flows}
          onAdd={config.addFlow}
          onPatch={config.updateFlow}
          onRemove={(index) => void config.removeFlow(index)}
        />
      </SettingsDisclosure>
    </div>
  );
};
