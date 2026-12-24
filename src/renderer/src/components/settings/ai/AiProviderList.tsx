import React from 'react';
import { AppSettings, LlmProviderConfig, LlmTestResult } from '../../../../../shared/types';
import { useAiUsage } from '../../../hooks/settings/useAiUsage';
import { AI_USAGE_LOCAL_NOTE } from '../../../utils/aiUsageViewUtils';
import { findActiveLlmProvider } from '../../../utils/aiTabUtils';
import { SettingsEmpty } from '../SettingsCard';
import { AiProviderRow } from './AiProviderCard';

interface AiProviderListProps {
  settings: AppSettings;
  isTestingLlmId: string | null;
  llmTestResults: Record<string, LlmTestResult>;
  onSetActive: (id: string) => void;
  onTest: (provider: LlmProviderConfig) => Promise<void>;
  onToggle: (id: string, enabled: boolean) => void;
  onEdit: (provider: Partial<LlmProviderConfig>) => void;
  onDelete: (id: string) => void;
}

export const AiProviderList: React.FC<AiProviderListProps> = ({ settings, isTestingLlmId, llmTestResults, ...actions }) => {
  const providers = settings.llmProviders || [];
  const activeId = findActiveLlmProvider(providers, settings.activeLlmProviderId)?.id;
  const { report } = useAiUsage('30d');

  if (providers.length === 0) {
    return <SettingsEmpty>Nenhum motor cadastrado. Escolha um dos atalhos abaixo ou clique em Novo motor.</SettingsEmpty>;
  }

  return (
    <div>
      <ul className="divide-y divide-border border-y border-border">
        {providers.map((provider) => (
          <AiProviderRow
            key={provider.id}
            provider={provider}
            isActive={activeId === provider.id}
            isTesting={isTestingLlmId === provider.id}
            testResult={llmTestResults[provider.id]}
            usage={report?.byProvider.find((g) => g.key === provider.id)}
            limit={report?.limits.find((l) => l.providerId === provider.id)}
            {...actions}
          />
        ))}
      </ul>
      <p className="mt-2 max-w-3xl text-xs text-muted-foreground">{AI_USAGE_LOCAL_NOTE}</p>
    </div>
  );
};
