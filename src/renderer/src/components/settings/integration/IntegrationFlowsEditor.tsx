import React from 'react';
import { Plus } from 'lucide-react';
import type { IntegrationFlowDefinition } from '../../../../../shared/integrationTypes';
import { SETTINGS_BUTTON_CLASS, SettingsEmpty } from '../SettingsCard';
import { IntegrationFlowCard } from './IntegrationFlowCard';

interface IntegrationFlowsEditorProps {
  flows: IntegrationFlowDefinition[];
  onAdd: () => void;
  onPatch: (index: number, patch: Partial<IntegrationFlowDefinition>) => void;
  onRemove: (index: number) => void;
}

/** Fluxos do WSH: que lote cada um abre no CH e como provar que o dado chegou ao PDV. */
export const IntegrationFlowsEditor: React.FC<IntegrationFlowsEditorProps> = ({ flows, onAdd, onPatch, onRemove }) => (
  <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <p className="min-w-0 flex-1 basis-64 max-w-3xl text-xs leading-relaxed text-muted-foreground">
        Cada fluxo diz que lote abre no CH e como provar que o dado chegou ao PDV. O número do lote liga as camadas: entra nas consultas e
        no filtro dos logs. O que ficar em branco aparece no rastreio como &quot;sem evidência&quot;, nunca como ok.
      </p>
      <button type="button" onClick={onAdd} className={SETTINGS_BUTTON_CLASS}>
        <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Adicionar fluxo
      </button>
    </div>

    {flows.length === 0 ? (
      <SettingsEmpty>Nenhum fluxo ainda. Comece pelo de saída que você mais testa, como produto ou preço. A venda é de entrada e não usa lote.</SettingsEmpty>
    ) : (
      flows.map((flow, index) => (
        <IntegrationFlowCard key={flow.id} flow={flow} index={index} onPatch={(patch) => onPatch(index, patch)} onRemove={() => onRemove(index)} />
      ))
    )}
  </div>
);
