import React from 'react';
import { Code2, FlaskConical, Layers, type LucideIcon } from 'lucide-react';
import { USER_ROLES, USER_ROLE_HINTS, USER_ROLE_LABELS, type UserRole } from '../../../../../shared/userRole';

const ROLE_ICONS: Record<UserRole, LucideIcon> = { dev: Code2, qa: FlaskConical, both: Layers };

interface RoleOptionsProps {
  value: UserRole | undefined;
  onChange: (role: UserRole) => void;
  name: string;
  /** Lado a lado quando há largura (Configurações); empilhado na pergunta única. */
  columns?: boolean;
}

/** Os três papéis como opções de rádio com a explicação do que cada um muda. Usado na pergunta única e nas Configurações. */
export const RoleOptions: React.FC<RoleOptionsProps> = ({ value, onChange, name, columns }) => (
  <div role="radiogroup" aria-label="Seu papel" className={`grid gap-2 ${columns ? '@2xl:grid-cols-3' : ''}`}>
    {USER_ROLES.map((role) => {
      const Icon = ROLE_ICONS[role];
      const selected = value === role;
      return (
        <label
          key={role}
          className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
            selected ? 'border-primary bg-accent' : 'border-border hover:bg-muted'
          }`}
        >
          <input type="radio" name={name} value={role} checked={selected} onChange={() => onChange(role)} className="sr-only" />
          <Icon className={`mt-0.5 w-4 h-4 shrink-0 ${selected ? 'text-primary' : 'text-muted-foreground'}`} aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold text-foreground">{USER_ROLE_LABELS[role]}</span>
            <span className="block text-xs leading-relaxed text-muted-foreground">{USER_ROLE_HINTS[role]}</span>
          </span>
        </label>
      );
    })}
  </div>
);
