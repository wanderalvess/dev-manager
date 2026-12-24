import React from 'react';
import { LlmProviderConfig, DEFAULT_LLM_PROVIDER_TEMPLATES } from '../../../../../shared/types';
import { SETTINGS_BUTTON_CLASS } from '../SettingsCard';

interface AiPresetGridProps {
  onApplyTemplate: (template: Omit<LlmProviderConfig, 'id'>) => void;
}

/** Atalhos de cadastro: abrem o formulário já com endereço e modelo preenchidos. */
export const AiPresetGrid: React.FC<AiPresetGridProps> = ({ onApplyTemplate }) => (
  <div className="border-t border-border pt-4 space-y-2">
    <p id="ai-presets-label" className="text-xs text-muted-foreground">
      Começar com endereço e modelo já preenchidos:
    </p>
    <div role="group" aria-labelledby="ai-presets-label" className="flex flex-wrap gap-2">
      {DEFAULT_LLM_PROVIDER_TEMPLATES.map((tmpl) => (
        <button key={tmpl.name} type="button" onClick={() => onApplyTemplate(tmpl)} className={SETTINGS_BUTTON_CLASS} title={tmpl.model}>
          {tmpl.name}
        </button>
      ))}
    </div>
  </div>
);
