import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { normalizeUserRole } from '../../../../../shared/userRole';
import { SECTION_TITLE_CLASS } from '../../ui/PageHeader';
import { RoleOptions } from './RoleOptions';

interface RoleSettingsCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

/** Aparência → Seu papel: Dev, QA ou ambos. Só muda destaque e ordem dos módulos; ninguém perde acesso a nada. */
export const RoleSettingsCard: React.FC<RoleSettingsCardProps> = ({ settings, setSettings }) => (
  <section id="field-userRole" aria-labelledby="settings-user-role" className="rounded-xl border border-border bg-card p-5 space-y-3">
    <div>
      <h3 id="settings-user-role" className={SECTION_TITLE_CLASS}>
        Seu papel
      </h3>
      <p className="text-xs text-muted-foreground">
        Destaca e sobe no menu os módulos do seu dia a dia. Todos os módulos continuam disponíveis, e o papel também separa Dev e QA no
        resumo de uso.
      </p>
    </div>
    <RoleOptions name="settings-user-role" value={normalizeUserRole(settings.userRole)} onChange={(userRole) => setSettings((prev) => ({ ...prev, userRole }))} />
  </section>
);
