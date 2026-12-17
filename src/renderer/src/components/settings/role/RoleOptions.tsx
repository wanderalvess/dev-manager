import React from 'react';
import { Code2, FlaskConical, Layers, type LucideIcon } from 'lucide-react';
import { USER_ROLES, USER_ROLE_HINTS, USER_ROLE_LABELS, type UserRole } from '../../../../../shared/userRole';

const ROLE_ICONS: Record<UserRole, LucideIcon> = { dev: Code2, qa: FlaskConical, both: Layers };

interface RoleOptionsProps {
  value: UserRole | undefined;
  onChange: (role: UserRole) => void;
  name: string;
}

/** Os três papéis como opções de rádio com a explicação do que cada um muda. Usado na pergunta única e nas Configurações. */
export const RoleOptions: React.FC<RoleOptionsProps> = ({ value, onChange, name }) => (
  <div role="radiogroup" aria-label="Seu papel" className="grid gap-2">
    {USER_ROLES.map((role) => {
      const Icon = ROLE_ICONS[role];
      const selected = value === role;
      return (
        <label
          key={role}
          className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
            selected ? 'border-primary bg-primary/10' : 'border-border/80 hover:border-border hover:bg-muted/40'
          }`}
        >
          <input type="radio" name={name} value={role} checked={selected} onChange={() => onChange(role)} className="sr-only" />
          <span className="w-8 h-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center shrink-0 border border-border/60">
            <Icon className="w-4 h-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold text-foreground">{USER_ROLE_LABELS[role]}</span>
            <span className="block text-2xs text-muted-foreground">{USER_ROLE_HINTS[role]}</span>
          </span>
        </label>
      );
    })}
  </div>
);
