import React from 'react';
import { Check, Copy, FileSpreadsheet, Plus, ShieldCheck } from 'lucide-react';
import type { QualityTabMode } from '../../../utils/qualityPageView';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import { PageHeader } from '../../ui/PageHeader';
import { UnderlineTabs } from '../../ui/UnderlineTabs';

interface QualityPageHeaderProps {
  tabMode: QualityTabMode;
  onTabChange: (tab: QualityTabMode) => void;
  itemsCount: number;
  readinessScore: number;
  /** Sem falha, bloqueio, pendência nem teste em andamento: só assim o selo fica verde. */
  releaseReady: boolean;
  releaseVersion: string;
  onReleaseVersionChange: (value: string) => void;
  copiedKey: string | null;
  onCopyReport: () => void;
  onOpenAddModal: () => void;
}

const BADGE = 'px-2 rounded-full text-xs font-medium tabular-nums';

export const QualityPageHeader: React.FC<QualityPageHeaderProps> = ({
  tabMode,
  onTabChange,
  itemsCount,
  readinessScore,
  releaseReady,
  releaseVersion,
  onReleaseVersionChange,
  copiedKey,
  onCopyReport,
  onOpenAddModal
}) => (
  <PageHeader
    page="quality"
    description="Cenários cadastrados à mão, salvos só neste computador"
    tabs={
      <UnderlineTabs<QualityTabMode>
        ariaLabel="Seções de Homologação"
        active={tabMode}
        onChange={onTabChange}
        tabs={[
          {
            id: 'matrix',
            label: 'Matriz',
            icon: FileSpreadsheet,
            badge: <span className={`${BADGE} bg-muted text-muted-foreground`}>{itemsCount}</span>
          },
          {
            id: 'readiness',
            label: 'Prontidão',
            icon: ShieldCheck,
            badge: (
              <span className={`${BADGE} ${releaseReady ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>
                {readinessScore}%
              </span>
            )
          }
        ]}
      />
    }
    actions={
      <>
        <label className="flex items-center gap-1.5 bg-card border border-input rounded-lg px-3 h-9 text-sm focus-within:ring-2 focus-within:ring-ring">
          <span className="text-muted-foreground">Versão</span>
          <input
            type="text"
            value={releaseVersion}
            onChange={(e) => onReleaseVersionChange(e.target.value)}
            placeholder="ex.: v2.0.0"
            className="bg-transparent text-foreground font-mono font-medium focus:outline-hidden w-24"
            title="Versão em homologação, citada no relatório"
          />
        </label>
        <button type="button" onClick={onCopyReport} className={UI_BUTTON_CLASS} title="Copia em Markdown, para colar no Teams, no Azure DevOps ou no Jira">
          {copiedKey === 'report' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
          Copiar relatório
        </button>
        <button type="button" onClick={onOpenAddModal} className={UI_PRIMARY_BUTTON_CLASS}>
          <Plus className="w-4 h-4" />
          Novo cenário
        </button>
      </>
    }
  />
);
