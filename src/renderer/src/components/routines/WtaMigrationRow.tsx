import React from 'react';
import type { WtaMigration } from '../../../../shared/types';
import { isMigrationMissing, isMigrationPending } from '../../../../shared/routineDependencies';
import { canUpdateMigration } from '../../hooks/useWtaMigrations';
import { rowClass } from './areaUi';

export const WTA_OBJECT_GRID = 'grid grid-cols-[18px_minmax(0,1fr)_7rem_7rem] @3xl:grid-cols-[18px_minmax(0,1fr)_7rem_8rem_8rem_6rem]';

interface WtaMigrationRowProps {
  migration: WtaMigration;
  active: boolean;
  checked: boolean;
  disabled: boolean;
  onToggle: (m: WtaMigration) => void;
  onSelect: (nome: string) => void;
}

/** Um objeto de banco do WTA: marca para atualizar, tipo e versão instalada → disponível. */
export const WtaMigrationRow: React.FC<WtaMigrationRowProps> = ({ migration: m, active, checked, disabled, onToggle, onSelect }) => {
  const pending = isMigrationPending(m);
  return (
    <li className={`${WTA_OBJECT_GRID} ${rowClass(active)}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled || !canUpdateMigration(m)}
        onChange={() => onToggle(m)}
        aria-label={`Atualizar ${m.nome}`}
        className="h-4 w-4 rounded border-border disabled:opacity-30"
      />
      <button type="button" onClick={() => onSelect(m.nome)} aria-current={active} className="min-w-0 text-left cursor-pointer">
        <span className="block font-mono font-semibold text-foreground truncate" title={m.nome}>{m.nome}</span>
        {m.descricao && m.descricao !== m.nome && <span className="block text-xs text-muted-foreground truncate">{m.descricao}</span>}
      </button>
      <span className="hidden @3xl:block text-xs text-muted-foreground truncate">{m.tipo}</span>
      <span className="font-mono text-xs text-foreground truncate">{isMigrationMissing(m) ? <span className="font-sans text-muted-foreground">não instalado</span> : m.versaoAtual}</span>
      <span className="font-mono text-xs text-foreground truncate">{pending ? m.versao : <span className="font-sans text-success @3xl:hidden">em dia</span>}</span>
      <span className={`hidden @3xl:block text-xs ${pending ? 'text-warning' : 'text-success'}`}>{pending ? 'pendente' : 'em dia'}</span>
    </li>
  );
};
