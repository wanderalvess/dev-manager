import React from 'react';
import { VALIDATION_SCENARIOS, type ValidationScenarioId } from '../../../utils/validationScenarios';
import { UnderlineTabs } from '../../ui/UnderlineTabs';

interface ValidationScenarioTabsProps {
  active: ValidationScenarioId;
  onChange: (id: ValidationScenarioId) => void;
}

const TABS = VALIDATION_SCENARIOS.map(({ id, label, icon, description }) => ({ id, label, icon, title: description }));

/** Uma aba por cenário de validação. */
export const ValidationScenarioTabs: React.FC<ValidationScenarioTabsProps> = ({ active, onChange }) => (
  <UnderlineTabs tabs={TABS} active={active} onChange={onChange} ariaLabel="Cenários de validação" />
);
