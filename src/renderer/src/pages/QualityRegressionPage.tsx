import React, { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { QaRegressionRunner } from '../components/quality/QaRegressionRunner';
import { QaRegressionTemplatesManager } from '../components/quality/QaRegressionTemplatesManager';
import { QA_REGRESSION_TOUR_STEPS, QA_REGRESSION_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/qaTours';
import { QualityPageShell } from '../components/quality/page/QualityPageShell';
import { useQualityPageSettings } from '../hooks/quality/page/useQualityPageSettings';

interface QualityRegressionPageProps {
  onNavigate?: (tab: string) => void;
  settingsVersion?: number;
  isActive?: boolean;
}

export const QualityRegressionPage: React.FC<QualityRegressionPageProps> = ({ onNavigate, settingsVersion }) => {
  const { settings } = useQualityPageSettings(settingsVersion);
  const [isTemplatesManagerOpen, setIsTemplatesManagerOpen] = useState(false);
  const [templatesVersion, setTemplatesVersion] = useState(0);
  const closeTemplates = () => {
    setIsTemplatesManagerOpen(false);
    setTemplatesVersion((v) => v + 1);
  };
  return (
    <QualityPageShell
      tour={{ steps: QA_REGRESSION_TOUR_STEPS, storageKey: QA_REGRESSION_TOUR_STORAGE_KEY }}
      icon={FlaskConical}
      title="Validador Regressivo"
      description="Valide dados no Oracle com templates de asserções, variáveis e payloads de API."
    >
      {isTemplatesManagerOpen && <QaRegressionTemplatesManager onBack={closeTemplates} />}
      {/* O executor continua montado: payload, variáveis e resultado estão lá na volta */}
      <div className={isTemplatesManagerOpen ? 'hidden' : 'contents'}>
        <QaRegressionRunner
          settings={settings}
          templatesVersion={templatesVersion}
          onNavigate={onNavigate}
          onOpenTemplatesManager={() => setIsTemplatesManagerOpen(true)}
        />
      </div>
    </QualityPageShell>
  );
};
