import React from 'react';
import { countByStatus } from '../../../../../shared/testCompleteAnalysis';
import type { TestCompleteRun } from '../../../../../shared/testCompleteTypes';
import { formatDuration, formatPercent, plural } from '../../../../../shared/testCompleteText';
import { describeDelta } from '../../../utils/testCompleteView';

const TONE = { good: 'text-success', bad: 'text-danger', neutral: 'text-muted-foreground' } as const;

export const SummaryCards: React.FC<{ run: TestCompleteRun; previous?: TestCompleteRun }> = ({ run, previous }) => {
  const now = countByStatus(run.scenarios);
  const before = previous && countByStatus(previous.scenarios);
  const rate = (counts: typeof now) => (counts.total ? (counts.passed / counts.total) * 100 : 0);
  const cards = [
    { label: 'Aprovação', value: formatPercent(now.passed, now.total), detail: `${now.passed} de ${plural(now.total, 'cenário', 'cenários')}`, delta: before && describeDelta(rate(now), rate(before), ' p.p.', true) },
    { label: 'Falhas', value: String(now.failed), detail: `${formatPercent(now.failed, now.total)} dos cenários`, delta: before && describeDelta(now.failed, before.failed, '', false) },
    { label: 'Alertas', value: String(now.warning), detail: now.other ? `e ${now.other} com status desconhecido` : 'cenários com alerta', delta: before && describeDelta(now.warning, before.warning, '', false) },
    {
      label: 'Duração',
      value: formatDuration(run.durationMinutes),
      detail: run.machine || 'máquina não informada',
      delta: run.durationMinutes !== null && previous && previous.durationMinutes !== null ? describeDelta(run.durationMinutes, previous.durationMinutes, ' min', false) : undefined
    }
  ];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((card) => (
        <div key={card.label} className="rounded-xl bg-card border border-border p-4 min-w-0">
          <div className="text-xs text-muted-foreground">{card.label}</div>
          <div className="text-2xl font-bold text-foreground mt-1">{card.value}</div>
          <div className="text-xs text-muted-foreground truncate" title={card.detail}>{card.detail}</div>
          {card.delta && <div className={`text-xs mt-1 ${TONE[card.delta.tone]}`}>{card.delta.text}</div>}
        </div>
      ))}
    </div>
  );
};
