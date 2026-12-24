import React from 'react';
import { AiLimitStatus, AiUsageGroup, LlmProviderConfig, LlmTestResult } from '../../../../../shared/types';
import { Switch } from '../../ui/Switch';
import { formatEndpoint, maskApiKey } from '../../../utils/aiTabUtils';
import { evaluateLimit } from '../../../../../shared/aiUsageLimits';
import { describeLimits, formatCost, formatTokens } from '../../../utils/aiUsageViewUtils';
import { SETTINGS_BUTTON_CLASS, SETTINGS_GHOST_BUTTON_CLASS } from '../SettingsCard';
import { SettingsRemoveButton, SettingsStatus } from '../SettingsControls';

interface AiProviderRowProps {
  provider: LlmProviderConfig;
  isActive: boolean;
  isTesting: boolean;
  testResult: LlmTestResult | undefined;
  /** Tokens dos últimos 30 dias deste motor (contador local). */
  usage?: AiUsageGroup;
  /** Uso do dia e do mês (gravado); o teto vem do próprio `provider`, então a edição aparece sem salvar. */
  limit?: AiLimitStatus;
  onSetActive: (id: string) => void;
  onTest: (provider: LlmProviderConfig) => Promise<void>;
  onToggle: (id: string, enabled: boolean) => void;
  onEdit: (provider: Partial<LlmProviderConfig>) => void;
  onDelete: (id: string) => void;
}

/** Um motor da lista: o que é, quanto usou e as ações, em uma linha só quando há largura. */
export const AiProviderRow: React.FC<AiProviderRowProps> = ({
  provider,
  isActive,
  isTesting,
  testResult,
  usage,
  limit,
  onSetActive,
  onTest,
  onToggle,
  onEdit,
  onDelete
}) => {
  const limitState = evaluateLimit(provider, limit?.dayUsed ?? 0, limit?.monthUsed ?? 0);
  const limits = describeLimits(limitState);
  const limitTone = limitState?.level === 'blocked' ? 'text-danger' : limitState?.level === 'warning' ? 'text-warning' : '';
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className={`min-w-0 flex-1 basis-72 ${provider.enabled ? '' : 'opacity-60'}`}>
        <p className="flex flex-wrap items-center gap-x-2 text-[13px] font-semibold text-foreground">
          {provider.name}
          {isActive && <SettingsStatus tone="success">Em uso</SettingsStatus>}
        </p>
        <p className="font-mono text-xs text-muted-foreground break-words" title={provider.baseUrl || 'Endereço padrão'}>
          {provider.model} · {formatEndpoint(provider.baseUrl)} · {maskApiKey(provider)}
        </p>
        <p className="text-xs text-muted-foreground">
          {usage
            ? `Últimos 30 dias: ${formatTokens(usage.totalTokens)} tokens em ${usage.calls} ${usage.calls === 1 ? 'chamada' : 'chamadas'}`
            : 'Sem uso nos últimos 30 dias'}
          {usage?.costEstimate !== undefined && `, cerca de ${formatCost(usage.costEstimate)}`}
          {limits && (
            <span className={limitTone} title={limitState?.message}>
              {' '}
              · teto {limits}
              {limitState?.level === 'warning' ? ', acima de 80%' : limitState?.level === 'blocked' ? ', bloqueado' : ''}
            </span>
          )}
        </p>
        {testResult && (
          <p role="status" className={`mt-0.5 text-xs break-words ${testResult.success ? 'text-success' : 'text-danger'}`}>
            {testResult.message}
            {testResult.latencyMs !== undefined && ` (${testResult.latencyMs} ms)`}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Switch size="sm" checked={provider.enabled} onChange={(enabled) => onToggle(provider.id, enabled)} label={`${provider.name} disponível`} />
          Disponível
        </span>
        {!isActive && (
          <button type="button" onClick={() => onSetActive(provider.id)} className={SETTINGS_BUTTON_CLASS} aria-label={`Usar ${provider.name}`}>
            Usar este
          </button>
        )}
        <button type="button" onClick={() => void onTest(provider)} disabled={isTesting} className={SETTINGS_BUTTON_CLASS}>
          {isTesting ? 'Testando…' : 'Testar conexão'}
        </button>
        <button type="button" onClick={() => onEdit({ ...provider })} className={SETTINGS_GHOST_BUTTON_CLASS} aria-label={`Editar ${provider.name}`}>
          Editar
        </button>
        <SettingsRemoveButton label={`Remover ${provider.name}`} onClick={() => onDelete(provider.id)} />
      </div>
    </li>
  );
};
