import React from 'react';
import { Plus } from 'lucide-react';
import {
  AppSettings,
  LlmProviderConfig,
  LlmTestResult
} from '../../../../../shared/types';
import { createNewLlmProviderDraft, findActiveLlmProvider, isNewLlmProvider, keepsSavedKey, llmProviderNeedsKey } from '../../../utils/aiTabUtils';
import { SETTINGS_BUTTON_CLASS, SettingsCard } from '../SettingsCard';
import { SettingsStatus } from '../SettingsControls';
import { AiPresetGrid } from '../ai/AiPresetGrid';
import { AiProviderList } from '../ai/AiProviderList';
import { AiProviderForm } from '../ai/AiProviderForm';
import { KnowledgeBaseCard } from '../ai/KnowledgeBaseCard';

interface AiTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  editingLlmProvider: Partial<LlmProviderConfig> | null;
  setEditingLlmProvider: (provider: Partial<LlmProviderConfig> | null) => void;
  isTestingLlmId: string | null;
  llmTestResults: Record<string, LlmTestResult>;
  showLlmFormKey: boolean;
  setShowLlmFormKey: (show: boolean) => void;
  handleApplyLlmTemplate: (template: Omit<LlmProviderConfig, 'id'>) => void;
  handleSaveLlmProvider: () => void;
  handleDeleteLlmProvider: (id: string) => void;
  handleToggleLlmProvider: (id: string, enabled: boolean) => void;
  handleSetActiveLlmProvider: (id: string) => void;
  handleTestLlmConnection: (provider: LlmProviderConfig) => Promise<void>;
}

export const AiTab: React.FC<AiTabProps> = ({
  settings,
  setSettings,
  editingLlmProvider,
  setEditingLlmProvider,
  isTestingLlmId,
  llmTestResults,
  showLlmFormKey,
  setShowLlmFormKey,
  handleApplyLlmTemplate,
  handleSaveLlmProvider,
  handleDeleteLlmProvider,
  handleToggleLlmProvider,
  handleSetActiveLlmProvider,
  handleTestLlmConnection
}) => {
  const active = findActiveLlmProvider(settings.llmProviders, settings.activeLlmProviderId);
  return (
    <div className="space-y-4" id="field-ai">
      <SettingsCard
        title={
          <span className="flex flex-wrap items-center gap-x-2">
            Motores de IA
            {!active ? (
              <SettingsStatus tone="warning">Nenhum em uso</SettingsStatus>
            ) : (
              llmProviderNeedsKey(active) && <SettingsStatus tone="warning">Falta a chave de {active.name}</SettingsStatus>
            )}
          </span>
        }
        description="O Hub responde com o motor em uso. A chave é sua (OpenAI, Gemini, Claude, OpenRouter) e fica só neste PC; o Ollama nem precisa dela."
        actions={
          <button type="button" onClick={() => setEditingLlmProvider(createNewLlmProviderDraft(Date.now()))} className={SETTINGS_BUTTON_CLASS}>
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Novo motor
          </button>
        }
      >
        <AiProviderList
          settings={settings}
          isTestingLlmId={isTestingLlmId}
          llmTestResults={llmTestResults}
          onSetActive={handleSetActiveLlmProvider}
          onTest={handleTestLlmConnection}
          onToggle={handleToggleLlmProvider}
          onEdit={setEditingLlmProvider}
          onDelete={handleDeleteLlmProvider}
        />

        {editingLlmProvider ? (
          <AiProviderForm
            provider={editingLlmProvider}
            onChange={setEditingLlmProvider}
            showKey={showLlmFormKey}
            onToggleShowKey={setShowLlmFormKey}
            onSave={handleSaveLlmProvider}
            isNew={isNewLlmProvider(settings.llmProviders, editingLlmProvider.id)}
            hasSavedKey={keepsSavedKey(editingLlmProvider, settings.llmProviders)}
          />
        ) : (
          <AiPresetGrid onApplyTemplate={handleApplyLlmTemplate} />
        )}
      </SettingsCard>

      <KnowledgeBaseCard settings={settings} setSettings={setSettings} />
    </div>
  );
};
