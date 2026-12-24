import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { QaRegressionRunner } from '../components/quality/QaRegressionRunner';
import { QaRegressionTemplatesManager } from '../components/quality/QaRegressionTemplatesManager';
import { QaRegressionTemplatesHelpModal } from '../components/quality/modals/QaRegressionTemplatesHelpModal';
import { QA_REGRESSION_TOUR_STEPS, QA_REGRESSION_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/qaTours';
import { QualityPageShell } from '../components/quality/page/QualityPageShell';
import { QualitySettingsError } from '../components/quality/page/QualitySettingsError';
import { UI_BUTTON_CLASS } from '../components/ui/LoadState';
import { useQualityPageSettings } from '../hooks/quality/page/useQualityPageSettings';

interface QualityRegressionPageProps {
  onNavigate?: (tab: string) => void;
  settingsVersion?: number;
  isActive?: boolean;
}

export const QualityRegressionPage: React.FC<QualityRegressionPageProps> = ({ onNavigate, settingsVersion }) => {
  const { settings, loadError, reload } = useQualityPageSettings(settingsVersion);
  const [isTemplatesManagerOpen, setIsTemplatesManagerOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [templatesVersion, setTemplatesVersion] = useState(0);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const closeTemplates = () => {
    setIsTemplatesManagerOpen(false);
    setTemplatesVersion((v) => v + 1);
  };
  return (
    <QualityPageShell
      page="quality-regression"
      tour={{ steps: QA_REGRESSION_TOUR_STEPS, storageKey: QA_REGRESSION_TOUR_STORAGE_KEY }}
      description="Confira no Oracle se os dados gravados batem com o payload, usando templates de verificação."
      actions={
        <button type="button" onClick={() => setIsHelpOpen(true)} className={UI_BUTTON_CLASS}>
          <HelpCircle className="w-3.5 h-3.5" />
          Como usar
        </button>
      }
    >
      {loadError && <QualitySettingsError error={loadError} onRetry={reload} />}
      {isTemplatesManagerOpen && <QaRegressionTemplatesManager onBack={closeTemplates} onSelectTemplate={setSelectedTemplateId} />}
      {/* O executor continua montado: payload, variáveis e resultado estão lá na volta */}
      <div className={isTemplatesManagerOpen ? 'hidden' : 'contents'}>
        <QaRegressionRunner
          settings={settings}
          templatesVersion={templatesVersion}
          selectedTemplateId={selectedTemplateId}
          onSelectTemplate={setSelectedTemplateId}
          onNavigate={onNavigate}
          onOpenTemplatesManager={() => setIsTemplatesManagerOpen(true)}
        />
      </div>
      <QaRegressionTemplatesHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </QualityPageShell>
  );
};
