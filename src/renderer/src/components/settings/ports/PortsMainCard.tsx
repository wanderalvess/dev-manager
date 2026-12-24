import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { getWebUrl, resolveWebPortal } from '../../../../../shared/webPortal';
import { getAppPage } from '../../../utils/appPages';
import { SettingsCard } from '../SettingsCard';
import { SettingsOwnerLink } from '../SettingsOwnerLink';
import { SETTINGS_SECTIONS, type SettingsTab } from '../settingsSections';

interface PortsMainCardProps {
  settings: AppSettings;
  onOpenSection: (tab: SettingsTab) => void;
  onNavigate?: (page: string) => void;
}

/** Portas que o próprio Hub usa, só para consulta: cada uma é editada na seção ou na tela dona. */
export const PortsMainCard: React.FC<PortsMainCardProps> = ({ settings, onOpenSection, onNavigate }) => {
  const toKaraf = { actionLabel: `Alterar em ${SETTINGS_SECTIONS.karaf.label}`, onAction: () => onOpenSection('karaf') };
  return (
    <SettingsCard title="Portas do Hub" description="Cada porta é editada num lugar só.">
      <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-x-10 gap-y-5">
        <SettingsOwnerLink
          label="Portal web"
          value={getWebUrl(settings)}
          hint={resolveWebPortal(settings).conflict ? 'Ainda na porta antiga, diferente do endereço do portal WTA.' : 'Segue o endereço do portal WTA.'}
          actionLabel={`Alterar em ${SETTINGS_SECTIONS.routines.label}`}
          onAction={() => onOpenSection('routines')}
        />
        <SettingsOwnerLink
          id="field-otlpPort"
          label="Receptor de telemetria (OTLP)"
          value={settings.apmReceiverPort ?? 4318}
          hint="Trocar a porta reinicia o receptor."
          actionLabel={`Abrir ${getAppPage('apm').label}`}
          onAction={() => onNavigate?.('apm')}
        />
        <SettingsOwnerLink label="SSH do Karaf" value={settings.karafSshPort ?? 8101} hint="Usada pelo console e pelo deploy de bundles." {...toKaraf} />
        <SettingsOwnerLink label="Debug da JVM" value={settings.karafDebugPort ?? 5005} hint="Onde a IDE conecta o debug remoto." {...toKaraf} />
      </div>
    </SettingsCard>
  );
};
