import React from 'react';
import { FileBarChart, ListOrdered, Settings2 } from 'lucide-react';
import { UnderlineTabs } from '../ui/UnderlineTabs';

export type TestCompleteTab = 'logs' | 'steps' | 'settings';

const TABS = [
  { id: 'logs', label: 'Comparar logs', icon: FileBarChart },
  { id: 'steps', label: 'Passo a passo', icon: ListOrdered },
  { id: 'settings', label: 'Configurações', icon: Settings2 }
] as const;

export const TestCompleteTabs: React.FC<{ tab: TestCompleteTab; onChange: (tab: TestCompleteTab) => void }> = ({ tab, onChange }) => (
  <UnderlineTabs tabs={TABS} active={tab} onChange={onChange} ariaLabel="Seções do TestComplete" />
);
