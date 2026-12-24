import React from 'react';
import type { IntegrationLayerConfig, IntegrationPdvSyncEndpoints } from '../../../../../shared/integrationTypes';
import { matchEnvironment, PDVSYNC_ENVIRONMENTS, type PdvSyncEnvironmentId } from '../../../../../shared/pdvSyncBatch';
import { missingLookupFields } from '../../../../../shared/pdvSyncConfig';
import { SETTINGS_GRID_3, SETTINGS_INPUT_CLASS, SETTINGS_SELECT_CLASS, SettingsField } from '../SettingsCard';
import { SettingsStatus } from '../SettingsControls';

interface PdvSyncEndpointsFieldsProps {
  idPrefix: string;
  layer: IntegrationLayerConfig;
  onChange: (patch: Partial<IntegrationPdvSyncEndpoints>) => void;
}

const CUSTOM = 'custom';

/**
 * Onde consultar o lote no PDVSync (CH): login, inquilino e os dois endereços de consulta. O atalho de ambiente preenche
 * os endereços de produção ou homologação dos layouts do WSH; um ambiente local usa endereços próprios.
 */
export const PdvSyncEndpointsFields: React.FC<PdvSyncEndpointsFieldsProps> = ({ idPrefix, layer, onChange }) => {
  const endpoints = layer.pdvsync ?? {};
  const environment = matchEnvironment(endpoints.batchStatusUrl, endpoints.storeStatusUrl);
  // Os segredos chegam vazios do servidor, só com o sinal de que estão salvos
  const missing = missingLookupFields(layer, true);

  const applyEnvironment = (value: string) => {
    const preset = PDVSYNC_ENVIRONMENTS.find((env) => env.id === (value as PdvSyncEnvironmentId));
    if (preset) onChange({ batchStatusUrl: preset.batchStatusUrl, storeStatusUrl: preset.storeStatusUrl });
  };

  return (
    <div className="space-y-3" id={`${idPrefix}-pdvsync`}>
      <div role="status">
        <p className="flex flex-wrap items-center gap-x-2 text-[13px] font-semibold text-foreground">
          Consulta de lote no PDVSync
          {missing.length === 0 && <SettingsStatus tone="success">Completa</SettingsStatus>}
        </p>
        {missing.length > 0 && (
          <p className="text-xs text-muted-foreground">Faltam: {missing.join(', ')}. Sem isso o rastreio não usa o PDVSync.</p>
        )}
      </div>
      <div className={SETTINGS_GRID_3}>
        <SettingsField label="Endereço do login (RAC)" htmlFor={`${idPrefix}-pdvsync-racUrl`} className="@4xl:col-span-2" hint="O mesmo da variável URL_RAC_PDVSYNC do WSH.">
          <input
            id={`${idPrefix}-pdvsync-racUrl`}
            value={endpoints.racUrl || ''}
            onChange={(e) => onChange({ racUrl: e.target.value })}
            className={SETTINGS_INPUT_CLASS}
            placeholder="https://.../connect/token"
          />
        </SettingsField>
        <SettingsField label="Inquilino" htmlFor={`${idPrefix}-pdvsync-tenantId`} hint="Código usado nos caminhos da API de lote.">
          <input
            id={`${idPrefix}-pdvsync-tenantId`}
            value={endpoints.tenantId || ''}
            onChange={(e) => onChange({ tenantId: e.target.value })}
            className={SETTINGS_INPUT_CLASS}
            autoComplete="off"
          />
        </SettingsField>
        <SettingsField label="Ambiente" htmlFor={`${idPrefix}-pdvsync-env`} hint="Preenche os dois endereços de consulta.">
          <select
            id={`${idPrefix}-pdvsync-env`}
            value={environment ?? CUSTOM}
            onChange={(e) => applyEnvironment(e.target.value)}
            className={SETTINGS_SELECT_CLASS}
          >
            <option value={CUSTOM}>Personalizado</option>
            {PDVSYNC_ENVIRONMENTS.map((env) => (
              <option key={env.id} value={env.id}>
                {env.label}
              </option>
            ))}
          </select>
        </SettingsField>
        <SettingsField label="Consultar lote" htmlFor={`${idPrefix}-pdvsync-batchUrl`}>
          <input
            id={`${idPrefix}-pdvsync-batchUrl`}
            value={endpoints.batchStatusUrl || ''}
            onChange={(e) => onChange({ batchStatusUrl: e.target.value })}
            className={SETTINGS_INPUT_CLASS}
            placeholder="https://.../LoteExternoRetornos"
          />
        </SettingsField>
        <SettingsField label="Status por loja" htmlFor={`${idPrefix}-pdvsync-storeUrl`} optional hint="Sem ele, vale só o status do lote inteiro.">
          <input
            id={`${idPrefix}-pdvsync-storeUrl`}
            value={endpoints.storeStatusUrl || ''}
            onChange={(e) => onChange({ storeStatusUrl: e.target.value })}
            className={SETTINGS_INPUT_CLASS}
            placeholder="https://.../LojaLoteStatusretorno"
          />
        </SettingsField>
      </div>
    </div>
  );
};
