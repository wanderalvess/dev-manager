import React from 'react';
import type { IntegrationFlowDefinition } from '../../../../../shared/integrationTypes';
import { validateFlow } from '../../../utils/integrationSettingsUtils';
import { Switch } from '../../ui/Switch';
import {
  SETTINGS_GRID_2,
  SETTINGS_GRID_3,
  SETTINGS_INPUT_CLASS,
  SETTINGS_SELECT_CLASS,
  SETTINGS_TEXT_INPUT_CLASS,
  SETTINGS_TEXTAREA_CLASS,
  SettingsField
} from '../SettingsCard';
import { SettingsRemoveButton } from '../SettingsControls';
import { IntegrationIssues } from './IntegrationIssues';

interface IntegrationFlowCardProps {
  flow: IntegrationFlowDefinition;
  index: number;
  onPatch: (patch: Partial<IntegrationFlowDefinition>) => void;
  onRemove: () => void;
}

export const IntegrationFlowCard: React.FC<IntegrationFlowCardProps> = ({ flow, index, onPatch, onRemove }) => {
  const id = `integration-flow-${index}`;
  const name = flow.name || `Fluxo ${index + 1}`;
  const trigger = flow.trigger ?? { method: 'POST' as const, path: '' };
  const patchTrigger = (patch: Partial<IntegrationFlowDefinition['trigger']>) => onPatch({ trigger: { ...trigger, ...patch } });
  const patchEvidence = (patch: Partial<IntegrationFlowDefinition['evidence']>) =>
    onPatch({ evidence: { ...flow.evidence, ...patch } });
  const patchMarkers = (patch: NonNullable<IntegrationFlowDefinition['logMarkers']>) =>
    onPatch({ logMarkers: { ...flow.logMarkers, ...patch } });

  return (
    <div className="space-y-4 border-t border-border pt-4">
      <div className="flex items-center gap-2">
        <h4 className="min-w-0 flex-1 text-[13px] font-semibold text-foreground">{name}</h4>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Switch size="sm" checked={flow.enabled !== false} onChange={(enabled) => onPatch({ enabled })} label={`${name} ativo`} />
          Ativo
        </span>
        <SettingsRemoveButton label={`Remover ${name}`} onClick={onRemove} />
      </div>

      <div className={SETTINGS_GRID_3}>
        <SettingsField label="Nome do fluxo" htmlFor={`${id}-name`}>
          <input id={`${id}-name`} value={flow.name} onChange={(e) => onPatch({ name: e.target.value })} className={SETTINGS_TEXT_INPUT_CLASS} placeholder="Produto" />
        </SettingsField>
        <SettingsField label="Tipo de lote no CH" htmlFor={`${id}-batchType`} optional hint="Só referência: o rastreio consulta o lote pelo número.">
          <input id={`${id}-batchType`} value={flow.chBatchType} onChange={(e) => onPatch({ chBatchType: e.target.value })} className={SETTINGS_INPUT_CLASS} />
        </SettingsField>
        <SettingsField label="API no WinThor" htmlFor={`${id}-winthorApi`} hint="Caminho que o WSH chama.">
          <input id={`${id}-winthorApi`} value={flow.winthorApiPath || ''} onChange={(e) => onPatch({ winthorApiPath: e.target.value })} className={SETTINGS_INPUT_CLASS} placeholder="/winthor/integracao/.../produtos" />
        </SettingsField>
      </div>

      <div className="grid grid-cols-1 @2xl:grid-cols-4 gap-x-5 gap-y-4">
        <SettingsField label="Disparo no WSH" htmlFor={`${id}-trigger-method`}>
          <select id={`${id}-trigger-method`} value={trigger.method} onChange={(e) => patchTrigger({ method: e.target.value as 'GET' | 'POST' })} className={SETTINGS_SELECT_CLASS}>
            <option value="POST">POST</option>
            <option value="GET">GET</option>
          </select>
        </SettingsField>
        <SettingsField label="Caminho do disparo" htmlFor={`${id}-trigger-path`} className="@2xl:col-span-3" hint="Depois do endereço do WSH. Deixe em branco enquanto ele não tiver um disparo por API.">
          <input id={`${id}-trigger-path`} value={trigger.path} onChange={(e) => patchTrigger({ path: e.target.value })} className={SETTINGS_INPUT_CLASS} placeholder="/fluxos/produto/executar" />
        </SettingsField>
      </div>
      {trigger.method === 'POST' && (
        <SettingsField label="Corpo do disparo (JSON)" htmlFor={`${id}-trigger-body`}>
          <textarea id={`${id}-trigger-body`} value={trigger.body || ''} onChange={(e) => patchTrigger({ body: e.target.value })} className={SETTINGS_TEXTAREA_CLASS} spellCheck={false} />
        </SettingsField>
      )}

      <div className={SETTINGS_GRID_2}>
        <SettingsField label="Consulta no PDV (Postgres)" htmlFor={`${id}-pdvQuery`} optional hint="Confirma no banco do PDV o que o PDVSync informa por loja; só SELECT. Binds de texto: :lote, :inicio e :fim (AAAA-MM-DD HH:MM:SS, hora local). Com count(*) vale o número; senão, as linhas.">
          <textarea id={`${id}-pdvQuery`} value={flow.evidence.pdvQuery} onChange={(e) => patchEvidence({ pdvQuery: e.target.value })} className={SETTINGS_TEXTAREA_CLASS} spellCheck={false} placeholder="select count(*) from ... where lote = :lote" />
        </SettingsField>
        <SettingsField label="Consulta no WinThor (Oracle)" htmlFor={`${id}-oracleQuery`} optional hint="O dado existe na retaguarda? Mesmos binds e regras; no Oracle use TO_DATE(:inicio, 'YYYY-MM-DD HH24:MI:SS').">
          <textarea id={`${id}-oracleQuery`} value={flow.evidence.oracleQuery || ''} onChange={(e) => patchEvidence({ oracleQuery: e.target.value })} className={SETTINGS_TEXTAREA_CLASS} spellCheck={false} />
        </SettingsField>
      </div>

      <div className="grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-4 gap-x-5 gap-y-4">
        <SettingsField label="Espera pela descida (s)" htmlFor={`${id}-wait`}>
          <input id={`${id}-wait`} type="number" min={1} value={flow.evidence.pdvWaitSeconds} onChange={(e) => patchEvidence({ pdvWaitSeconds: parseInt(e.target.value, 10) || 0 })} className={SETTINGS_INPUT_CLASS} />
        </SettingsField>
        <SettingsField label="JSONPath dos itens" htmlFor={`${id}-itemsPath`} hint="Onde contar itens no retorno do WinThor.">
          <input id={`${id}-itemsPath`} value={flow.evidence.expectedItemsJsonPath || ''} onChange={(e) => patchEvidence({ expectedItemsJsonPath: e.target.value })} className={SETTINGS_INPUT_CLASS} placeholder="$.data" />
        </SettingsField>
        <SettingsField label="Marcador no log do WSH" htmlFor={`${id}-marker-wsh`} hint="Texto além do número do lote.">
          <input id={`${id}-marker-wsh`} value={flow.logMarkers?.wsh || ''} onChange={(e) => patchMarkers({ wsh: e.target.value })} className={SETTINGS_INPUT_CLASS} />
        </SettingsField>
        <SettingsField label="Marcador no log do CH" htmlFor={`${id}-marker-ch`}>
          <input id={`${id}-marker-ch`} value={flow.logMarkers?.ch || ''} onChange={(e) => patchMarkers({ ch: e.target.value })} className={SETTINGS_INPUT_CLASS} />
        </SettingsField>
      </div>

      <IntegrationIssues issues={validateFlow(flow)} />
    </div>
  );
};
