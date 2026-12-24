import React from 'react';
import { Activity } from 'lucide-react';
import { AppSettings, LlmProviderConfig, LlmTestResult } from '../../../../../shared/types';
import { useAiUsage } from '../../../hooks/settings/useAiUsage';
import { AI_USAGE_LOCAL_NOTE } from '../../../utils/aiUsageViewUtils';
import { findActiveLlmProvider } from '../../../utils/aiTabUtils';
import { AiProviderCard } from './AiProviderCard';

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

export const AiProviderList: React.FC<AiProviderListProps> = ({
  settings,
  isTestingLlmId,
  llmTestResults,
  onSetActive,
  onTest,
  onToggle,
  onEdit,
  onDelete
}) => {
  const providers = settings.llmProviders || [];
  const activeId = findActiveLlmProvider(providers, settings.activeLlmProviderId)?.id;
  const { report } = useAiUsage('30d');

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-foreground flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-primary" />
          Motores configurados ({providers.length})
        </span>
        <span className="text-2xs text-muted-foreground">O Hub responde com o motor em uso.</span>
      </div>

      {providers.length === 0 ? (
        <div className="py-6 text-center text-xs text-muted-foreground border border-dashed border-border/60 rounded-lg">
          Nenhum motor configurado. Selecione um preset acima ou clique em{' '}
          <strong className="text-foreground">Novo motor</strong>.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {providers.map((provider) => (
            <AiProviderCard
              key={provider.id}
              provider={provider}
              isActive={activeId === provider.id}
              isTesting={isTestingLlmId === provider.id}
              testResult={llmTestResults[provider.id]}
              usage={report?.byProvider.find((g) => g.key === provider.id)}
              limit={report?.limits.find((l) => l.providerId === provider.id)}
              onSetActive={onSetActive}
              onTest={onTest}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
      <p className="text-2xs text-muted-foreground">{AI_USAGE_LOCAL_NOTE}</p>
    </div>
  );
};
