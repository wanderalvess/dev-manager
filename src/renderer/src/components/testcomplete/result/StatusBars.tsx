import React from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, XCircle, type LucideIcon } from 'lucide-react';
import type { TestCompleteCounts } from '../../../../../shared/testCompleteAnalysis';
import type { TestCompleteStatus } from '../../../../../shared/testCompleteTypes';
import { STATUS_LABEL } from '../../../../../shared/testCompleteText';

// No tema claro, warning e danger lado a lado se confundem para quem tem daltonismo; as listras separam os dois sem depender da cor.
const STRIPED_WARNING = 'bg-[repeating-linear-gradient(135deg,hsl(var(--warning))_0_2px,hsl(var(--warning)/0.4)_2px_5px)]';

const STATUS_STYLE: Record<TestCompleteStatus, { bar: string; ink: string; icon: LucideIcon }> = {
  passed: { bar: 'bg-success', ink: 'text-success', icon: CheckCircle2 },
  warning: { bar: STRIPED_WARNING, ink: 'text-warning', icon: AlertTriangle },
  failed: { bar: 'bg-danger', ink: 'text-danger', icon: XCircle },
  other: { bar: 'bg-muted-foreground', ink: 'text-muted-foreground', icon: HelpCircle }
};
const ORDER: TestCompleteStatus[] = ['passed', 'warning', 'failed', 'other'];

export const StatusChip: React.FC<{ status: TestCompleteStatus }> = ({ status }) => {
  const { ink, icon: Icon } = STATUS_STYLE[status];
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-foreground">
      <Icon className={`w-3.5 h-3.5 ${ink}`} /> {STATUS_LABEL[status]}
    </span>
  );
};

/** "Outro" só entra na legenda quando algum cenário veio com status desconhecido. */
export const StatusLegend: React.FC<{ showOther: boolean }> = ({ showOther }) => (
  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
    {ORDER.filter((status) => status !== 'other' || showOther).map((status) => (
      <span key={status} className="inline-flex items-center gap-1.5">
        <span className={`w-2.5 h-2.5 rounded-[2px] ${STATUS_STYLE[status].bar}`} /> {STATUS_LABEL[status]}
      </span>
    ))}
  </div>
);

/** Barra empilhada; a largura total é proporcional a `max`, para as linhas serem comparáveis entre si. */
export const StatusBar: React.FC<{ counts: TestCompleteCounts; max: number }> = ({ counts, max }) => {
  const shown = ORDER.filter((status) => counts[status] > 0);
  const text = shown.map((status) => `${STATUS_LABEL[status]}: ${counts[status]}`).join(' · ');
  return (
    <div className="h-4 w-full" role="img" aria-label={text} title={text}>
      <div className="flex h-full gap-[2px]" style={{ width: `${max ? (counts.total / max) * 100 : 0}%` }}>
        {shown.map((status) => (
          <span key={status} className={`h-full min-w-[3px] last:rounded-r-[4px] ${STATUS_STYLE[status].bar}`} style={{ flexGrow: counts[status], flexBasis: 0 }} />
        ))}
      </div>
    </div>
  );
};
