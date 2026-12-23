import React from 'react';
import type { FailureConcentration } from '../../../../../shared/testCompleteAnalysis';
import type { FailureFilter } from '../../../utils/testCompleteView';
import { plural } from '../../../utils/testCompleteView';
import { Section } from '../Section';

interface Card {
  value: string;
  title: string;
  detail: string;
  filter: Omit<FailureFilter, 'text'>;
}

function buildCards({ failures, topAreas, topCombination, stoppedBeforeValidation }: FailureConcentration): Card[] {
  const cards: Card[] = [];
  if (topAreas) {
    cards.push({
      value: `${topAreas.failures} de ${failures}`,
      title: `falhas em ${topAreas.names.length} das ${plural(topAreas.totalAreas, 'área', 'áreas')}`,
      detail: topAreas.names.join(' · '),
      filter: { label: `Áreas: ${topAreas.names.join(', ')}`, areas: topAreas.names }
    });
  }
  if (topCombination) {
    cards.push({
      value: plural(topCombination.scenarios, 'cenário', 'cenários'),
      title: `${topCombination.scenarios === 1 ? 'falha' : 'falham'} só por ${topCombination.fields.join(', ')}`,
      detail: 'Uma correção pode resolver todos. Confira primeiro a regra ou a massa de dados.',
      filter: { label: `Só ${topCombination.fields.join(', ')}`, exactFields: topCombination.fields }
    });
  }
  if (stoppedBeforeValidation > 0) {
    cards.push({
      value: `${stoppedBeforeValidation} de ${failures}`,
      title: stoppedBeforeValidation === 1 ? 'parou antes da validação' : 'pararam antes da validação',
      detail: 'Erro de tela, objeto ou script. Confira o ambiente antes de abrir defeito de produto.',
      filter: { label: 'Pararam antes da validação', exactFields: [] }
    });
  }
  return cards;
}

export const ConcentrationPanel: React.FC<{ concentration: FailureConcentration; onSelect: (filter: Omit<FailureFilter, 'text'>) => void }> = ({
  concentration,
  onSelect
}) => (
  <Section title="Onde está a concentração" hint="Clique em um item para ver só esses cenários na lista de falhas.">
    <div className="space-y-2">
      {buildCards(concentration).map((card) => (
        <button
          key={card.title}
          type="button"
          onClick={() => onSelect(card.filter)}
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
