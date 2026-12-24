import React from 'react';
import { Play, ShieldCheck, FileCode2, FileSpreadsheet } from 'lucide-react';
import type { TautCoverageReport } from '../../../../../shared/types';
import { UnderlineTabs, type UnderlineTab } from '../../ui/UnderlineTabs';

export type TautSubTab = 'runner' | 'coverage' | 'specs' | 'intake';

interface TautSubTabsProps {
  activeSubTab: TautSubTab;
  onChange: (tab: TautSubTab) => void;
  coverageReport: TautCoverageReport | null;
  specsCount: number;
}

const badge = (text: string) => <span className="px-2 rounded-full text-xs font-medium bg-muted text-muted-foreground">{text}</span>;

export const TautSubTabs: React.FC<TautSubTabsProps> = ({ activeSubTab, onChange, coverageReport, specsCount }) => {
  const tabs: UnderlineTab<TautSubTab>[] = [
    { id: 'runner', label: 'Execução', icon: Play },
    { id: 'coverage', label: 'Cobertura do Zephyr', icon: ShieldCheck, badge: coverageReport && badge(`${coverageReport.coveragePercentage}%`) },
    { id: 'specs', label: 'Arquivos de teste', icon: FileCode2, badge: badge(String(specsCount)) },
    { id: 'intake', label: 'Roteiro do CSV', icon: FileSpreadsheet }
  ];
  return (
    <div className="border-b border-border">
      <UnderlineTabs tabs={tabs} active={activeSubTab} onChange={onChange} ariaLabel="Partes do TAUT" />
    </div>
  );
};
