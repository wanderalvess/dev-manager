import React from 'react';
import type { MonitoredPortConfig, RealtimeLogSource, TrackedProcessConfig, TrackedServiceConfig } from '../../../../../shared/types';
import { inheritedValues, type HubDefaults } from '../../../../../shared/integrationInheritance';
import type {
  IntegrationLayerAuth,
  IntegrationLayerConfig,
  IntegrationLayerId,
  IntegrationPdvSyncEndpoints
} from '../../../../../shared/integrationTypes';
import { IntegrationLayerCard } from './IntegrationLayerCard';

interface IntegrationLayersEditorProps {
  layers: IntegrationLayerConfig[];
  services: TrackedServiceConfig[];
  processes: TrackedProcessConfig[];
  ports: MonitoredPortConfig[];
  logSources: RealtimeLogSource[];
  /** URL, login e pasta do Karaf já salvos em outras telas, herdados pela camada WinThor. */
  defaults: HubDefaults;
  onPatchLayer: (layer: IntegrationLayerId, patch: Partial<IntegrationLayerConfig>) => void;
  onPatchLayerAuth: (layer: IntegrationLayerId, patch: Partial<IntegrationLayerAuth>) => void;
  onPatchLayerPdvSync: (layer: IntegrationLayerId, patch: Partial<IntegrationPdvSyncEndpoints>) => void;
  onBrowseLog: (layer: IntegrationLayerId) => void;
}

/** As quatro camadas da cadeia WinThor → WSH → CH → PDV, sempre na ordem em que a integração passa por elas. */
export const IntegrationLayersEditor: React.FC<IntegrationLayersEditorProps> = ({
  layers,
  services,
  processes,
  ports,
  logSources,
  defaults,
  onPatchLayer,
  onPatchLayerAuth,
  onPatchLayerPdvSync,
  onBrowseLog
}) => (
  <div className="space-y-6">
    <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
      Preencha só o que quer conferir: campo em branco é pulado. Na camada WinThor, em branco vale o que já está nas outras telas.
    </p>
    {layers.map((layer) => (
      <IntegrationLayerCard
        key={layer.layer}
        layer={layer}
        services={services}
        processes={processes}
        ports={ports}
        logSources={logSources}
        inherited={inheritedValues(layer, defaults)}
        onPatch={(patch) => onPatchLayer(layer.layer, patch)}
        onPatchAuth={(patch) => onPatchLayerAuth(layer.layer, patch)}
        onPatchPdvSync={(patch) => onPatchLayerPdvSync(layer.layer, patch)}
        onBrowseLog={() => onBrowseLog(layer.layer)}
      />
    ))}
  </div>
);
