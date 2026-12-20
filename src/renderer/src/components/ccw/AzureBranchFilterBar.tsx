import React from 'react';
import type { AzureBranchFilterKey, AzureBranchKind } from '../../../../shared/azureBranchFilter';

const LABELS: Record<AzureBranchKind, string> = {
  master: 'Master',
  support: 'Suporte',
  release: 'Release',
  develop: 'Develop'
};

interface AzureBranchFilterBarProps {
  value: AzureBranchFilterKey;
  onChange: (key: AzureBranchFilterKey) => void;
  /** Botões de tipo de branch disponíveis agora (a release só entra dentro do período configurado). */
  filters: AzureBranchKind[];
  /** Quantos itens o filtro está escondendo. */
  hiddenCount: number;
}

const pill = (active: boolean) =>
  `px-2.5 py-1 rounded-lg text-2xs font-bold border transition-colors cursor-pointer ${
    active ? 'bg-primary/15 text-primary border-primary/40' : 'bg-card text-muted-foreground border-border hover:bg-muted'
  }`;

/** Filtro por branch da lista de versões liberadas: Todas, Master, Suporte e (no período) Release. */
export const AzureBranchFilterBar: React.FC<AzureBranchFilterBarProps> = ({ value, onChange, filters, hiddenCount }) => (
  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por branch">
    <button type="button" className={pill(value === 'all')} onClick={() => onChange('all')}>
      Todas
    </button>
    {filters.map((kind) => (
      <button key={kind} type="button" className={pill(value === kind)} onClick={() => onChange(kind)}>
        {LABELS[kind]}
      </button>
    ))}
    <button
      type="button"
      className="ml-auto text-2xs text-muted-foreground hover:text-foreground underline cursor-pointer"
      onClick={() => onChange(value === 'any' ? 'all' : 'any')}
      title="As branches de feature e de dev ficam escondidas por padrão"
    >
      {value === 'any' ? 'Voltar ao filtro' : `Mostrar todas as branches${hiddenCount > 0 ? ` (${hiddenCount} escondidas)` : ''}`}
    </button>
  </div>
);
