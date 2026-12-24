import React from 'react';
import { SECTION_TITLE_CLASS } from '../../ui/PageHeader';
import { HELP_SECTIONS, helpSectionGroupTitle, type HelpCategory } from '../helpSections';

interface HelpSectionHeaderProps {
  category: HelpCategory;
}

/** Abre cada seção da Ajuda: o grupo em mono, o título e a frase do que ela resolve. */
export const HelpSectionHeader: React.FC<HelpSectionHeaderProps> = ({ category }) => {
  const section = HELP_SECTIONS[category];
  const group = helpSectionGroupTitle(category);
  return (
    <div className="border-b border-border pb-3">
      {group && <span className="font-mono text-xs font-bold tracking-[0.14em] uppercase text-primary">{group}</span>}
      <h2 className={SECTION_TITLE_CLASS}>{section.label}</h2>
      <p className="text-xs text-muted-foreground">{section.description}</p>
    </div>
  );
};
