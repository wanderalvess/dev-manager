import React, { useMemo } from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { NAV_THEME_GROUPS } from '../../header/headerNavConfig';
import { SETTINGS_CARDS_2, SettingsCard } from '../SettingsCard';
import { SETTINGS_SECTIONS, SETTINGS_SECTION_GROUPS, type SettingsTab } from '../settingsSections';
import { buildSectionSummaries } from '../../../utils/settingsOverviewSummary';
import type { SetupChecklistItemStatus } from '../../../utils/settingsListEditors';
import { OverviewEssentials } from './OverviewEssentials';
import { OverviewTransferCard } from './OverviewTransferCard';

interface SettingsOverviewProps {
  settings: AppSettings;
  checklist: Array<SetupChecklistItemStatus & { action?: () => void; actionLabel?: string }>;
  onOpenSection: (tab: SettingsTab) => void;
  importExport: {
    fileInputRef: React.RefObject<HTMLInputElement>;
    handleExportSettings: (sanitizePasswords: boolean) => void;
    handleImportFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  };
}

const TOTAL_MODULES = NAV_THEME_GROUPS.reduce((sum, group) => sum + group.items.length, 0);

/** Primeira seção das Configurações: o que falta, o que está valendo e o importar/exportar. */
export const SettingsOverview: React.FC<SettingsOverviewProps> = ({ settings, checklist, onOpenSection, importExport }) => {
  const summaries = useMemo(() => buildSectionSummaries(settings, TOTAL_MODULES), [settings]);
  // Só entra quem tem valor para mostrar: a lista completa das seções já é o menu ao lado
  const inUse = SETTINGS_SECTION_GROUPS.flatMap((group) => group.sections).filter((id) => summaries[id]);
  return (
    <div className="space-y-4">
      <OverviewEssentials checklist={checklist} />

      <div className={SETTINGS_CARDS_2}>
        <SettingsCard title="Em uso agora">
          <ul className="divide-y divide-border border-t border-border">
            {inUse.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onOpenSection(id)}
                  title={`Abrir ${SETTINGS_SECTIONS[id].label}`}
                  className="group flex w-full items-baseline justify-between gap-4 rounded-md py-2 text-left text-[13px] cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="shrink-0 text-muted-foreground group-hover:text-primary">{SETTINGS_SECTIONS[id].label}</span>
                  <span className="min-w-0 break-words text-right font-medium text-foreground">{summaries[id]}</span>
                </button>
              </li>
            ))}
          </ul>
        </SettingsCard>

        <div className="space-y-4">
          <OverviewTransferCard
            fileInputRef={importExport.fileInputRef}
            onExport={importExport.handleExportSettings}
            onImportFileChange={importExport.handleImportFileChange}
          />
          <p className="px-5 text-xs leading-relaxed text-muted-foreground">
            O que você muda fica pendente até clicar em <strong className="text-foreground">Salvar alterações</strong>, na barra que
            aparece no rodapé. O que grava direto tem a etiqueta <em>aplica na hora</em>.
          </p>
        </div>
      </div>
    </div>
  );
};
