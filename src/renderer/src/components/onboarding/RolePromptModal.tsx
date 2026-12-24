import React, { useState } from 'react';
import { UserCog } from 'lucide-react';
import type { UserRole } from '../../../../shared/userRole';
import { AppLogo } from '../AppLogo';
import { settingsPath } from '../../utils/settingsPath';
import { LAYER } from '../ui/layers';
import { Modal } from '../ui/Modal';
import { RoleOptions } from '../settings/role/RoleOptions';

interface RolePromptModalProps {
  isOpen: boolean;
  onSelect: (role: UserRole) => void;
}

/**
 * Pergunta única do papel (issue #15): aparece no primeiro uso e uma vez para quem já passou do onboarding.
 * Não tem "fechar": qualquer resposta vale, inclusive "Ambos", e a escolha pode ser trocada em Configurações.
 */
export const RolePromptModal: React.FC<RolePromptModalProps> = ({ isOpen, onSelect }) => {
  const [role, setRole] = useState<UserRole | undefined>(undefined);
  return (
    <Modal
      open={isOpen}
      onClose={() => undefined}
      dismissible={false}
      bare
      zIndexClass={LAYER.invite}
      ariaLabel="Qual é o seu papel?"
      panelClassName="bg-card text-card-foreground border border-border/80 rounded-xl shadow-lg max-w-md w-full max-h-[calc(100vh-2rem)] overflow-y-auto p-5 sm:p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200"
    >
      <div className="flex items-center space-x-3">
        <AppLogo size="md" />
        <div>
          <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">Seu papel</span>
          <h2 className="text-sm sm:text-base font-bold text-foreground mt-1 leading-tight">Como você usa o Hub Manager?</h2>
        </div>
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">
        Isso só muda o que fica em destaque e no topo do menu. Nenhum módulo é bloqueado, e dá para trocar depois em {settingsPath('appearance')}.
      </p>
      <RoleOptions name="onboarding-user-role" value={role} onChange={setRole} />
      <button
        type="button"
        disabled={!role}
        onClick={() => role && onSelect(role)}
        className="w-full h-10 rounded-xl bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <UserCog className="w-4 h-4" />
        Confirmar
      </button>
    </Modal>
  );
};
