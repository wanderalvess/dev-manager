import React from 'react';
import { Zap } from 'lucide-react';
import { TautAutomationPanel } from '../components/quality/TautAutomationPanel';
import { QA_TAUT_TOUR_STEPS, QA_TAUT_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/qaTours';
import { QualityPageShell } from '../components/quality/page/QualityPageShell';
import { useQualityPageSettings } from '../hooks/quality/page/useQualityPageSettings';
import { requestSettingsTab } from '../utils/settingsDeepLink';

interface QualityTautPageProps {
  onNavigate?: (tab: string) => void;
  settingsVersion?: number;
  isActive?: boolean;
}

export const QualityTautPage: React.FC<QualityTautPageProps> = ({ onNavigate, settingsVersion }) => {
  const { settings } = useQualityPageSettings(settingsVersion);
  return (
    <QualityPageShell
      tour={{ steps: QA_TAUT_TOUR_STEPS, storageKey: QA_TAUT_TOUR_STORAGE_KEY }}
      icon={Zap}
      title="TAUT (Cypress)"
      description="Automação de testes E2E: projeto, execução, cobertura e intake de casos via CSV."
    >
      <div className="flex-1 overflow-y-auto px-4 py-3 md:px-5 md:py-4">
        <TautAutomationPanel
          settings={settings}
          onNavigateToSettings={() => {
            requestSettingsTab('quality');
            onNavigate?.('settings');
          }}
        />
      </div>
    </QualityPageShell>
  );
};
