import { useCallback, useEffect, useState } from 'react';
import { normalizeUserRole, type UserRole } from '../../../../shared/userRole';
import { showToast } from '../../components/ToastHost';
import { settingsPath } from '../../utils/settingsPath';

/**
 * Pergunta única do papel (issue #15). `needsRole` fica `true` enquanto a configuração não tem papel; a
 * pergunta só abre quando `canAsk` (sem abertura, onboarding, tour ou outro convite na frente). Vale para
 * instalação nova e para quem já passou do onboarding. Reage a `settingsVersion` para refletir a troca
 * feita em Configurações.
 */
export function useUserRolePrompt(canAsk: boolean, settingsVersion: number, onSaved: () => void) {
  const [needsRole, setNeedsRole] = useState(false);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api?.getSettings) return;
    let cancelled = false;
    api
      .getSettings()
      .then((settings) => {
        if (!cancelled) setNeedsRole(normalizeUserRole(settings.userRole) === undefined);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [settingsVersion]);

  const selectRole = useCallback(
    async (role: UserRole) => {
      try {
        await window.electronAPI.saveSettings({ userRole: role });
        setNeedsRole(false);
        onSaved();
      } catch {
        showToast(`Não foi possível salvar o papel. Tente de novo em ${settingsPath('appearance')}.`, 'error');
      }
    },
    [onSaved]
  );

  return { isRolePromptOpen: needsRole && canAsk, selectRole };
}
