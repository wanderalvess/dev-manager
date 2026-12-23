import React from 'react';
import type { TestCompleteArea } from '../../../../../shared/testCompleteAnalysis';
import { formatStart } from '../../../../../shared/testCompleteText';
import { Section } from '../Section';
import { StatusBar, StatusLegend } from './StatusBars';

interface AreasPanelProps {
  areas: TestCompleteArea[];
  startedAt: number | null;
  onSelect: (area: string) => void;
}

export const AreasPanel: React.FC<AreasPanelProps> = ({ areas, startedAt, onSelect }) => {
  const max = Math.max(...areas.map((area) => area.counts.total), 0);
  return (
    <Section title="Resultado por área" hint={`Execução de ${formatStart(startedAt, false)} · áreas com mais falhas primeiro`}>
      <StatusLegend showOther={areas.some((area) => area.counts.other > 0)} />
      <ul className="mt-2 max-h-[26rem] overflow-y-auto">
        {areas.map(({ name, counts }) => (
          <li key={name}>
            <button
              type="button"
              disabled={counts.failed === 0}
              onClick={() => onSelect(name)}
              title={counts.failed ? 'Ver as falhas desta área' : undefined}
              className="w-full grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_9.5rem] items-center gap-3 px-2 py-1.5 rounded text-left text-xs enabled:hover:bg-muted enabled:cursor-pointer transition-colors"
            >
              <span className="text-foreground break-words">{name}</span>
              <StatusBar counts={counts} max={max} />
              <span className="text-muted-foreground tabular-nums">
                {counts.failed > 0 && <strong className="text-foreground">{counts.failed} {counts.failed === 1 ? 'falha' : 'falhas'}</strong>}
                {counts.failed > 0 ? ' em ' : `${counts.passed} de `}
                {counts.total}
                {counts.failed === 0 && (counts.total === 1 ? ' aprovado' : ' aprovados')}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
};
