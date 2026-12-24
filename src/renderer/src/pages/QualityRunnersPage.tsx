import React from 'react';
import { AutomatedTestRunners } from '../components/quality/AutomatedTestRunners';
import { QA_RUNNERS_TOUR_STEPS, QA_RUNNERS_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/qaTours';
import { QualityPageShell } from '../components/quality/page/QualityPageShell';
import { useQualityValidation } from '../hooks/quality/page/useQualityValidation';
import { getAppPage } from '../utils/appPages';

export const QualityRunnersPage: React.FC = () => {
  const validation = useQualityValidation();
  return (
    <QualityPageShell
      page="quality-runners"
      tour={{ steps: QA_RUNNERS_TOUR_STEPS, storageKey: QA_RUNNERS_TOUR_STORAGE_KEY }}
      description={`Rode suítes de teste na sua máquina e leve o resultado para a Homologação. O projeto Cypress do ${getAppPage('quality-taut').label} roda na tela dele.`}
    >
      <AutomatedTestRunners validationItems={validation.items} onSyncWithValidationMatrix={validation.handleSyncWithValidationMatrix} />
    </QualityPageShell>
  );
};
