import React from 'react';
import { PageTourButton } from '../ui/PageTourButton';
import { PAGE_TITLE_CLASS } from '../ui/PageHeader';
import { SETTINGS_SECTIONS, type SettingsTab } from './settingsSections';

interface SettingsSectionHeaderProps {
  tab: SettingsTab;
  /** Ação da seção inteira, na mesma linha do nome. */
  actions?: React.ReactNode;
  onOpenTour?: () => void;
}

/** Topo da coluna da direita: nome da seção, o que ela resolve, o tour e a ação. O grupo já está marcado no menu. */
export const SettingsSectionHeader: React.FC<SettingsSectionHeaderProps> = ({ tab, actions, onOpenTour }) => {
  const section = SETTINGS_SECTIONS[tab];
  return (
    <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-64">
        <h2 className={`${PAGE_TITLE_CLASS} leading-6`}>
          {section.label}
          {section.optional && <span className="ml-2 text-xs font-normal tracking-normal text-muted-foreground">opcional</span>}
        </h2>
        <p className="max-w-3xl text-xs leading-4 text-muted-foreground">{section.description}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {onOpenTour && <PageTourButton onClick={onOpenTour} />}
        {actions}
      </div>
    </div>
  );
};
