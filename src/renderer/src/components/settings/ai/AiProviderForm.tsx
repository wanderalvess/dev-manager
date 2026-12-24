import React, { useEffect, useRef, useState } from 'react';
import { LlmProviderConfig, LlmProviderType } from '../../../../../shared/types';
import { apiKeyPlaceholder, describeTemperature, formatTimeoutSeconds, secondsToTimeoutMs, switchProviderType } from '../../../utils/aiTabUtils';
import {
  SETTINGS_GHOST_BUTTON_CLASS,
  SETTINGS_GRID_2,
  SETTINGS_GRID_3,
  SETTINGS_INPUT_CLASS,
  SETTINGS_PRIMARY_BUTTON_CLASS,
  SETTINGS_SELECT_CLASS,
  SETTINGS_TEXT_INPUT_CLASS,
  SettingsAdvanced,
  SettingsField
} from '../SettingsCard';
import { SavedSecretBadge, SettingsSecretInput } from '../SettingsControls';
import { AiProviderLimitsFields } from './AiProviderLimitsFields';

interface AiProviderFormProps {
  provider: Partial<LlmProviderConfig>;
  onChange: (provider: Partial<LlmProviderConfig> | null) => void;
  showKey: boolean;
  onToggleShowKey: (show: boolean) => void;
  onSave: () => void;
  /** Motor que ainda não está na lista. */
  isNew: boolean;
  /** A chave já gravada continua valendo se o campo ficar em branco. */
  hasSavedKey: boolean;
}

/**
 * Guarda o texto digitado e só aplica o valor a partir de 5s: com o valor preso a `max(5, n)` a cada
 * tecla, digitar "45" virava "55" (o "4" já era corrigido para 5). Abaixo disso, sair do campo volta ao último válido.
 */
const TimeoutInput: React.FC<{ timeoutMs: number | undefined; onCommit: (timeoutMs: number) => void }> = ({ timeoutMs, onCommit }) => {
  const [text, setText] = useState(formatTimeoutSeconds(timeoutMs));

  useEffect(() => {
    setText(formatTimeoutSeconds(timeoutMs));
  }, [timeoutMs]);

  const handleChange = (value: string) => {
    setText(value);
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds >= 5) onCommit(secondsToTimeoutMs(seconds));
  };

  return (
    <input
      id="ai-provider-form-7"
      type="number"
      min="5"
      max="180"
      value={text}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={() => setText(formatTimeoutSeconds(timeoutMs))}
      className={SETTINGS_INPUT_CLASS}
    />
  );
};

export const AiProviderForm: React.FC<AiProviderFormProps> = ({ provider, onChange, showKey, onToggleShowKey, onSave, isNew, hasSavedKey }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const isLocal = provider.provider === 'ollama';

  // O formulário abre abaixo da lista de motores, fora da tela de quem clicou num atalho ou em
  // "Novo motor": traz ele para a vista ao abrir (ou ao trocar de motor).
  useEffect(() => {
    rootRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [provider.id]);

  return (
    <div ref={rootRef} className="border-t border-border pt-4 space-y-4">
      <h4 className="text-[13px] font-semibold text-foreground">{isNew ? `Novo motor${provider.name ? `: ${provider.name}` : ''}` : `Editar ${provider.name || 'motor'}`}</h4>

      <div className={SETTINGS_GRID_2}>
        <SettingsField label="Modelo" htmlFor="ai-provider-form-4">
          <input
            id="ai-provider-form-4"
            value={provider.model || ''}
            onChange={(e) => onChange({ ...provider, model: e.target.value })}
            placeholder="Ex: gpt-4o-mini, gemini-2.0-flash, llama3.2"
            className={SETTINGS_INPUT_CLASS}
          />
        </SettingsField>
        <SettingsField
          label="Chave de API"
          htmlFor="ai-provider-form-5"
          optional={isLocal}
          badge={<SavedSecretBadge saved={hasSavedKey} />}
          hint={isLocal ? undefined : 'Fica neste PC e não vai em "Exportar sem senhas".'}
        >
          <SettingsSecretInput
            id="ai-provider-form-5"
            value={provider.apiKey}
            onChange={(apiKey) => onChange({ ...provider, apiKey })}
            saved={hasSavedKey}
            placeholder={apiKeyPlaceholder(provider.provider)}
            visible={showKey}
            onVisibleChange={onToggleShowKey}
          />
        </SettingsField>
      </div>

      <SettingsAdvanced
        summary="Avançado: nome, endereço, protocolo, temperatura, tempo limite e teto de uso"
        defaultOpen={provider.provider === 'custom' || !provider.baseUrl}
      >
        <div className={SETTINGS_GRID_3}>
          <SettingsField label="Nome na lista" htmlFor="ai-provider-form-1">
            <input
              id="ai-provider-form-1"
              value={provider.name || ''}
              onChange={(e) => onChange({ ...provider, name: e.target.value })}
              placeholder="Ex: OpenAI do time"
              className={SETTINGS_TEXT_INPUT_CLASS}
            />
          </SettingsField>
          <SettingsField label="Protocolo" htmlFor="ai-provider-form-2">
            <select
              id="ai-provider-form-2"
              value={provider.provider || 'openai'}
              onChange={(e) => onChange(switchProviderType(provider, e.target.value as LlmProviderType))}
              className={SETTINGS_SELECT_CLASS}
            >
              <option value="openai">OpenAI e compatíveis (Groq, DeepSeek)</option>
              <option value="gemini">Google Gemini</option>
              <option value="anthropic">Anthropic Claude</option>
              <option value="ollama">Ollama (neste PC)</option>
              <option value="openrouter">OpenRouter</option>
              <option value="custom">Outro compatível com OpenAI</option>
            </select>
          </SettingsField>
          <SettingsField label="Endereço" htmlFor="ai-provider-form-3">
            <input
              id="ai-provider-form-3"
              value={provider.baseUrl || ''}
              onChange={(e) => onChange({ ...provider, baseUrl: e.target.value })}
              placeholder="Ex: https://api.openai.com/v1"
              className={SETTINGS_INPUT_CLASS}
            />
          </SettingsField>
          <SettingsField
            label="Temperatura"
            htmlFor="ai-provider-form-6"
            badge={
              <span className="text-xs text-muted-foreground">
                {(provider.temperature ?? 0.7).toFixed(2)} ({describeTemperature(provider.temperature)})
              </span>
            }
          >
            <input
              id="ai-provider-form-6"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={provider.temperature ?? 0.7}
              onChange={(e) => onChange({ ...provider, temperature: parseFloat(e.target.value) })}
              className="block h-9 w-full accent-primary cursor-pointer"
            />
          </SettingsField>
          <SettingsField label="Tempo limite (segundos)" htmlFor="ai-provider-form-7">
            <TimeoutInput timeoutMs={provider.timeoutMs} onCommit={(timeoutMs) => onChange({ ...provider, timeoutMs })} />
          </SettingsField>
        </div>
        <AiProviderLimitsFields key={provider.id ?? 'novo'} provider={provider} onChange={onChange} />
      </SettingsAdvanced>

      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={() => onChange(null)} className={SETTINGS_GHOST_BUTTON_CLASS}>
          Cancelar
        </button>
        <button type="button" onClick={onSave} className={SETTINGS_PRIMARY_BUTTON_CLASS}>
          Aplicar
        </button>
      </div>
    </div>
  );
};
