import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { PortsMainCard } from '../ports/PortsMainCard';
import { RemoteControlCard } from '../ports/RemoteControlCard';
import type { SettingsTab } from '../settingsSections';

interface PortsTabProps {
  settings: AppSettings;
  onOpenSection: (tab: SettingsTab) => void;
  onNavigate?: (page: string) => void;
}

/** Portas do próprio Hub e o controle pelo celular. As portas vigiadas ficam em Ambiente de debug. */
export const PortsTab: React.FC<PortsTabProps> = ({ settings, onOpenSection, onNavigate }) => (
  <div className="space-y-4">
    <PortsMainCard settings={settings} onOpenSection={onOpenSection} onNavigate={onNavigate} />
    <RemoteControlCard />
  </div>
);
