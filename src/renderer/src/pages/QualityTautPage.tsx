import React from 'react';
import { TautAutomationPanel } from '../components/quality/TautAutomationPanel';
import { QA_TAUT_TOUR_STEPS, QA_TAUT_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/qaTours';
import { QualityPageShell } from '../components/quality/page/QualityPageShell';
import { QualitySettingsError } from '../components/quality/page/QualitySettingsError';
import { useQualityPageSettings } from '../hooks/quality/page/useQualityPageSettings';
import { requestSettingsTab } from '../utils/settingsDeepLink';

interface QualityTautPageProps {
  onNavigate?: (tab: string) => void;
  settingsVersion?: number;
  isActive?: boolean;
}

export const QualityTautPage: React.FC<QualityTautPageProps> = ({ onNavigate, settingsVersion }) => {
  const { settings, loadError, reload } = useQualityPageSettings(settingsVersion);
  return (
    <QualityPageShell
      page="quality-taut"
      tour={{ steps: QA_TAUT_TOUR_STEPS, storageKey: QA_TAUT_TOUR_STORAGE_KEY }}
      description="Rode os testes do projeto Cypress e veja a cobertura dos casos do Zephyr."
    >
      {loadError && <QualitySettingsError error={loadError} onRetry={reload} />}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <TautAutomationPanel
          settings={settings}
          onNavigateToSettings={
            onNavigate &&
            (() => {
              requestSettingsTab('quality');
              onNavigate('settings');
            })
          }
        />
      </div>
    </QualityPageShell>
  );
};
