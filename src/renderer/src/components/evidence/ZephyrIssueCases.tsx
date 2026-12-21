import React from 'react';
import { ListPlus } from 'lucide-react';
import type { ZephyrIssueCases as IssueCases } from '../../../../shared/zephyrIssueCases';

const BTN =
  'h-9 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/** Casos do Zephyr vinculados à issue digitada: o QA marca os que vai executar e cada um vira uma evidência. */
export const ZephyrIssueCases: React.FC<{
  found: IssueCases;
  selected: string[];
  busy: boolean;
  onChange: (keys: string[]) => void;
  onCreate: () => void;
}> = ({ found, selected, busy, onChange, onCreate }) => {
  const all = found.cases.map((c) => c.key);
  return (
    <div className="rounded-[10px] border border-border bg-muted/20 p-2 space-y-2">
      <p className="text-xs font-medium text-foreground">
        {found.cases.length} {found.cases.length === 1 ? 'caso do Zephyr vinculado' : 'casos do Zephyr vinculados'} a {found.issueKey}
      </p>
      <div className="max-h-40 overflow-y-auto space-y-1">
        <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <input type="checkbox" checked={selected.length === all.length} onChange={(e) => onChange(e.target.checked ? all : [])} />
          Todos os casos ({selected.length}/{all.length})
        </label>
        {found.cases.map((c) => (
          <label key={c.key} className="flex items-baseline gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={selected.includes(c.key)}
              onChange={(e) => onChange(e.target.checked ? all.filter((k) => k === c.key || selected.includes(k)) : selected.filter((k) => k !== c.key))}
            />
            <span className="font-mono shrink-0">{c.key}</span>
            {c.name !== c.key && <span className="text-muted-foreground truncate">{c.name}</span>}
          </label>
        ))}
      </div>
      <button type="button" className={BTN} disabled={busy || selected.length === 0} onClick={onCreate}>
        <ListPlus className="w-4 h-4" /> Criar {selected.length > 0 ? `${selected.length} ` : ''}
        {selected.length === 1 ? 'evidência' : 'evidências'} dos casos marcados
      </button>
      <p className="text-xs text-muted-foreground">Cada caso entra com os passos, os dados de teste e o resultado esperado do Zephyr. O ciclo você informa ao publicar o resultado.</p>
    </div>
  );
};
