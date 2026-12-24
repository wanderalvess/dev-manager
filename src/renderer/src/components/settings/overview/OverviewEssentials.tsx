import React from 'react';
import type { SetupChecklistItemStatus } from '../../../utils/settingsListEditors';
import { SETTINGS_PRIMARY_BUTTON_CLASS, SettingsCard } from '../SettingsCard';
import { SettingsStatus } from '../SettingsControls';

interface OverviewEssentialsProps {
  checklist: Array<SetupChecklistItemStatus & { action?: () => void; actionLabel?: string }>;
}

/** O que deixa de funcionar enquanto o item falta. */
const WHY: Record<string, string> = {
  dirs: 'Sem ela, o Hub não encontra seus repositórios.',
  'karaf-path': 'Sem isso, o Hub não inicia, publica nem lê o log do servidor.',
  ide: 'Sem ele, os botões de abrir projeto não funcionam.',
  'karaf-creds': 'Sem eles, comandos OSGi e publicação de bundles falham.',
  database: 'Sem ela, não há consultas, objetos nem backup.'
};

/** O que falta, primeiro e com o botão que resolve; o que já está pronto cabe em uma linha. */
export const OverviewEssentials: React.FC<OverviewEssentialsProps> = ({ checklist }) => {
  const pending = checklist.filter((item) => !item.done);
  const ready = checklist.filter((item) => item.done);
  const title =
    pending.length === 0 ? 'Tudo pronto para usar o Hub' : pending.length === 1 ? 'Falta 1 ajuste essencial' : `Faltam ${pending.length} ajustes essenciais`;
  return (
    <SettingsCard tourId="settings-essentials" title={title}>
      {pending.length > 0 && (
        <ul className="divide-y divide-border border-t border-border">
          {pending.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <p className="text-[13px] font-semibold text-foreground">{item.label}</p>
                {WHY[item.id] && <p className="text-xs text-muted-foreground">{WHY[item.id]}</p>}
              </div>
              {item.action && (
                <button type="button" onClick={item.action} aria-label={`${item.actionLabel ?? 'Resolver'}: ${item.label}`} className={SETTINGS_PRIMARY_BUTTON_CLASS}>
                  {item.actionLabel ?? 'Resolver'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {ready.length > 0 && (
        <div className={`flex items-start gap-3 text-xs text-muted-foreground ${pending.length > 0 ? 'border-t border-border pt-4' : ''}`}>
          <SettingsStatus tone="success">Pronto</SettingsStatus>
          <p>{ready.map((item) => item.label).join(' · ')}</p>
        </div>
      )}
    </SettingsCard>
  );
};
