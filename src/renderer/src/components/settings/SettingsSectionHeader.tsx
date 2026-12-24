import React from 'react';
import { SETTINGS_SECTIONS, sectionGroupTitle, type SettingsTab } from './settingsSections';

interface SettingsSectionHeaderProps {
  tab: SettingsTab;
  actions?: React.ReactNode;
}

/** Abre cada seção: o grupo, o nome e a frase do que ela resolve. O nome da tela já está no PageHeader. */
export const SettingsSectionHeader: React.FC<SettingsSectionHeaderProps> = ({ tab, actions }) => {
  const section = SETTINGS_SECTIONS[tab];
  const eyebrow = [sectionGroupTitle(tab), section.optional && 'opcional'].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
      <div className="min-w-0">
        {eyebrow && <span className="text-xs font-medium text-muted-foreground">{eyebrow}</span>}
        <h2 className="text-base font-bold text-foreground tracking-tight">{section.label}</h2>
        <p className="text-xs text-muted-foreground">{section.description}</p>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
};
