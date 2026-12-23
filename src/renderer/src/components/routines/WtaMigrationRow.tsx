import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { WtaMigration } from '../../../../shared/types';
import { isMigrationMissing, isMigrationPending } from '../../../../shared/routineDependencies';
import { canUpdateMigration } from '../../hooks/useWtaMigrations';

interface WtaMigrationRowProps {
  migration: WtaMigration;
  checked: boolean;
  disabled: boolean;
  onToggle: (m: WtaMigration) => void;
}

/** Um objeto de banco do WTA: marca para atualizar, tipo e versão instalada → disponível. */
export const WtaMigrationRow: React.FC<WtaMigrationRowProps> = ({ migration: m, checked, disabled, onToggle }) => {
  const pending = isMigrationPending(m);
  const updatable = canUpdateMigration(m);
  return (
    <li>
      <label
        className={`grid grid-cols-[auto_auto_minmax(0,1fr)_8rem_7rem_7rem] items-center gap-3 px-3 py-2 text-xs ${
          updatable ? 'cursor-pointer hover:bg-muted/40' : ''
        } ${checked ? 'bg-primary/10' : ''}`}
      >
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled || !updatable}
          onChange={() => onToggle(m)}
          aria-label={`Atualizar ${m.nome}`}
          className="h-4 w-4 rounded border-border disabled:opacity-30"
        />
        {pending ? <AlertTriangle className="w-4 h-4 text-warning" /> : <CheckCircle2 className="w-4 h-4 text-success" />}
        <span className="min-w-0">
          <span className="block font-mono font-bold text-foreground truncate" title={m.nome}>{m.nome}</span>
          {m.descricao && m.descricao !== m.nome && <span className="block text-2xs text-muted-foreground truncate">{m.descricao}</span>}
        </span>
        <span className="text-2xs text-muted-foreground truncate">{m.tipo}</span>
        <span className="font-mono text-muted-foreground">{isMigrationMissing(m) ? 'não instalado' : m.versaoAtual}</span>
        <span className="font-mono text-foreground">{m.versao}</span>
      </label>
    </li>
  );
};
