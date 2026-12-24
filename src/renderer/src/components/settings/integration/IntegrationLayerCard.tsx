import React from 'react';
import { FolderOpen } from 'lucide-react';
import type { MonitoredPortConfig, RealtimeLogSource, TrackedProcessConfig, TrackedServiceConfig } from '../../../../../shared/types';
import { INHERITED_FROM, type InheritedField } from '../../../../../shared/integrationInheritance';
import {
  INTEGRATION_LAYER_LABELS,
  type IntegrationLayerAuth,
  type IntegrationLayerConfig,
  type IntegrationPdvSyncEndpoints
} from '../../../../../shared/integrationTypes';
import { usesPdvSyncLogin } from '../../../../../shared/pdvSyncConfig';
import { isLayerConfigured, parsePortInput, validateLayer } from '../../../utils/integrationSettingsUtils';
import { SETTINGS_BUTTON_CLASS, SETTINGS_GRID_3, SETTINGS_INPUT_CLASS, SettingsField } from '../SettingsCard';
import { SettingsStatus } from '../SettingsControls';
import { SETTINGS_SECTIONS } from '../settingsSections';
import { IntegrationIssues } from './IntegrationIssues';
import { IntegrationLayerAuthFields } from './IntegrationLayerAuthFields';
import { PdvSyncEndpointsFields } from './PdvSyncEndpointsFields';

interface IntegrationLayerCardProps {
  layer: IntegrationLayerConfig;
  services: TrackedServiceConfig[];
  /** Listas já cadastradas em Ambiente de debug e na tela Logs, oferecidas como sugestão. */
  processes?: TrackedProcessConfig[];
  ports?: MonitoredPortConfig[];
  logSources?: RealtimeLogSource[];
  /** O que a camada herda agora de outras telas (campo vazio e o Hub tem o valor). */
  inherited?: Partial<Record<InheritedField, string>>;
  onPatch: (patch: Partial<IntegrationLayerConfig>) => void;
  onPatchAuth: (patch: Partial<IntegrationLayerAuth>) => void;
  onPatchPdvSync: (patch: Partial<IntegrationPdvSyncEndpoints>) => void;
  onBrowseLog: () => void;
}

/** Uma camada da cadeia. As conexões de banco (WinThor e PDV) são escolhidas só no cartão Bancos, no topo da aba. */
export const IntegrationLayerCard: React.FC<IntegrationLayerCardProps> = ({
  layer,
  services,
  processes = [],
  ports = [],
  logSources = [],
  inherited = {},
  onPatch,
  onPatchAuth,
  onPatchPdvSync,
  onBrowseLog
}) => {
  const idPrefix = `integration-layer-${layer.layer}`;
  const label = INTEGRATION_LAYER_LABELS[layer.layer];
  const inheritedHint = (field: InheritedField) => (inherited[field] ? `Em branco, usa ${inherited[field]}, ${INHERITED_FROM[field]}.` : undefined);
  const configured = isLayerConfigured(layer);
  const inheriting = !configured && Object.keys(inherited).length > 0;

  return (
    <div className="space-y-4 border-t border-border pt-4" id={`${idPrefix}-card`}>
      <h4 className="flex flex-wrap items-center gap-x-2 text-[13px] font-semibold text-foreground">
        {label}
        <SettingsStatus tone={configured || inheriting ? 'success' : 'muted'}>
          {configured ? 'Configurada' : inheriting ? 'Usando as outras telas' : 'Não configurada'}
        </SettingsStatus>
      </h4>

      <div className={SETTINGS_GRID_3}>
        <SettingsField label="Endereço" htmlFor={`${idPrefix}-baseUrl`} className="@4xl:col-span-2" hint={inheritedHint('baseUrl')}>
          <input
            id={`${idPrefix}-baseUrl`}
            value={layer.baseUrl || ''}
            onChange={(e) => onPatch({ baseUrl: e.target.value })}
            className={SETTINGS_INPUT_CLASS}
            placeholder={inherited.baseUrl ?? 'http://localhost:9000'}
          />
        </SettingsField>
        <SettingsField label="Caminho de health" htmlFor={`${idPrefix}-healthPath`} hint="Em branco, o pré-voo testa só a porta.">
          <input
            id={`${idPrefix}-healthPath`}
            value={layer.healthPath || ''}
            onChange={(e) => onPatch({ healthPath: e.target.value })}
            className={SETTINGS_INPUT_CLASS}
            placeholder="/actuator/health"
          />
        </SettingsField>
        <SettingsField label="Porta" htmlFor={`${idPrefix}-port`}>
          <input
            id={`${idPrefix}-port`}
            type="number"
            min={1}
            max={65535}
            list={`${idPrefix}-port-options`}
            value={layer.port ?? ''}
            onChange={(e) => onPatch({ port: parsePortInput(e.target.value) })}
            className={SETTINGS_INPUT_CLASS}
          />
          <datalist id={`${idPrefix}-port-options`}>
            {ports.map((port) => (
              <option key={port.port} value={port.port}>
                {port.label}
              </option>
            ))}
          </datalist>
        </SettingsField>
        <SettingsField label="Serviço Windows" htmlFor={`${idPrefix}-service`} hint={`O nome usado em ${SETTINGS_SECTIONS.debug.label}.`}>
          <input
            id={`${idPrefix}-service`}
            list={`${idPrefix}-service-options`}
            value={layer.windowsServiceName || ''}
            onChange={(e) => onPatch({ windowsServiceName: e.target.value })}
            className={SETTINGS_INPUT_CLASS}
          />
          <datalist id={`${idPrefix}-service-options`}>
            {services.map((service) => (
              <option key={service.name} value={service.name}>
                {service.displayName}
              </option>
            ))}
          </datalist>
        </SettingsField>
        <SettingsField label="Processo" htmlFor={`${idPrefix}-process`}>
          <input
            id={`${idPrefix}-process`}
            list={`${idPrefix}-process-options`}
            value={layer.processName || ''}
            onChange={(e) => onPatch({ processName: e.target.value })}
            className={SETTINGS_INPUT_CLASS}
            placeholder="programa.exe"
          />
          <datalist id={`${idPrefix}-process-options`}>
            {processes.map((process) => (
              <option key={process.name} value={process.name}>
                {process.displayName}
              </option>
            ))}
          </datalist>
        </SettingsField>
        <SettingsField label="Arquivo de log" htmlFor={`${idPrefix}-log`} className="@2xl:col-span-2 @4xl:col-span-3" hint={inheritedHint('logFilePath')}>
          <div className="flex items-center gap-2">
            <input
              id={`${idPrefix}-log`}
              list={`${idPrefix}-log-options`}
              value={layer.logFilePath || ''}
              onChange={(e) => onPatch({ logFilePath: e.target.value })}
              className={`${SETTINGS_INPUT_CLASS} min-w-0`}
              placeholder={inherited.logFilePath ?? 'C:\\caminho\\do\\servico.log'}
            />
            <datalist id={`${idPrefix}-log-options`}>
              {logSources.map((source) => (
                <option key={source.id} value={source.filePath}>
                  {source.name}
                </option>
              ))}
            </datalist>
            <button type="button" onClick={onBrowseLog} aria-label={`Procurar: arquivo de log de ${label}`} className={SETTINGS_BUTTON_CLASS}>
              <FolderOpen className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" /> Procurar
            </button>
          </div>
        </SettingsField>
      </div>

      {layer.layer !== 'pdv' && <IntegrationLayerAuthFields idPrefix={idPrefix} layer={layer.layer} auth={layer.auth} onChange={onPatchAuth} hubLogin={inherited.auth} />}
      {usesPdvSyncLogin(layer) && <PdvSyncEndpointsFields idPrefix={idPrefix} layer={layer} onChange={onPatchPdvSync} />}

      <IntegrationIssues issues={validateLayer(layer)} />
    </div>
  );
};
