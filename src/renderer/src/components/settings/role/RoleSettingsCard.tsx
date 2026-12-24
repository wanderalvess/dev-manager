import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { normalizeUserRole } from '../../../../../shared/userRole';
import { SettingsCard } from '../SettingsCard';
import { RoleOptions } from './RoleOptions';

interface RoleSettingsCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  className?: string;
}

/** Aparência → Seu papel: Dev, QA ou ambos. Só muda destaque e ordem dos módulos; ninguém perde acesso a nada. */
export const RoleSettingsCard: React.FC<RoleSettingsCardProps> = ({ settings, setSettings, className }) => (
  <SettingsCard
    id="field-userRole"
    title="Seu papel"
    description="Destaca no menu o que você mais usa. Nenhum módulo some, e o resumo de uso separa Dev e QA por ele."
    className={className}
  >
    <RoleOptions
      columns
      name="settings-user-role"
      value={normalizeUserRole(settings.userRole)}
      onChange={(userRole) => setSettings((prev) => ({ ...prev, userRole }))}
    />
  </SettingsCard>
);
