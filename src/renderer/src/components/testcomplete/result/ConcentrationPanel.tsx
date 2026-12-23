import React from 'react';
import type { FailureConcentration } from '../../../../../shared/testCompleteAnalysis';
import type { FailureFilter } from '../../../utils/testCompleteView';
import { describeConcentration, type ConcentrationItem } from '../../../../../shared/testCompleteText';
import { Section } from '../Section';

type Selection = Omit<FailureFilter, 'text'>;

function filterOf(kind: ConcentrationItem['kind'], { topAreas, topCombination }: FailureConcentration): Selection {
  if (kind === 'areas') return { label: `Áreas: ${topAreas?.names.join(', ')}`, areas: topAreas?.names };
  if (kind === 'combination') return { label: `Só ${topCombination?.fields.join(', ')}`, exactFields: topCombination?.fields };
  return { label: 'Pararam antes da validação', exactFields: [] };
}

export const ConcentrationPanel: React.FC<{ concentration: FailureConcentration; onSelect: (filter: Selection) => void }> = ({
  concentration,
  onSelect
}) => (
  <Section title="Onde está a concentração" hint="Clique em um item para ver só esses cenários na lista de falhas.">
    <div className="space-y-2">
      {describeConcentration(concentration).map((card) => (
        <button
          key={card.kind}
          type="button"
          onClick={() => onSelect(filterOf(card.kind, concentration))}
          className="w-full text-left rounded-lg border border-border px-3 py-2.5 hover:bg-muted transition-colors cursor-pointer"
        >
          <span className="text-lg font-bold text-foreground">{card.value}</span>{' '}
          <span className="text-sm text-foreground">{card.title}</span>
          <span className="block text-xs text-muted-foreground mt-0.5 break-words">{card.detail}</span>
        </button>
      ))}
    </div>
  </Section>
);
