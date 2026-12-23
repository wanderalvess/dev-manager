import React, { useMemo, useState } from 'react';
import { ListChecks, Loader2, RefreshCw } from 'lucide-react';
import type { TestCompleteProjectListing } from '../../../../../shared/testCompleteProjectTypes';
import { plural } from '../../../../../shared/testCompleteText';
import type { useTestCompleteRoute } from '../../../hooks/testcomplete/useTestCompleteRoute';
import { filterOptions, filterRows, sortRows } from '../../../utils/testCompleteLibraryView';
import type { LibraryFilters, LibrarySort, ScenarioLibrary } from '../../../utils/testCompleteLibraryView';
import type { ScenarioRow } from '../../../utils/testCompleteStepView';
import { BUTTON_CLASS, Section } from '../Section';
import { LibraryFilterBar } from './LibraryFilterBar';
import { ScenarioTable } from './ScenarioTable';

/** Desenhar milhares de linhas trava a digitação da busca. */
const MAX_ROWS = 300;

interface Props {
  listings: TestCompleteProjectListing[] | null;
  rows: ScenarioRow[];
  library: ScenarioLibrary;
  /** Os resumos ainda estão sendo lidos. */
  reading: boolean;
  loading: boolean;
  filters: LibraryFilters;
  onFiltersChange: (filters: LibraryFilters) => void;
  route: ReturnType<typeof useTestCompleteRoute>;
  onOpen: (row: ScenarioRow) => void;
  onReload: () => void;
  onConfigure: () => void;
}

export const ScenarioList: React.FC<Props> = ({ listings, rows, library, reading, loading, filters, onFiltersChange, route, onOpen, onReload, onConfigure }) => {
  const [sort, setSort] = useState<LibrarySort>(null);
  const options = useMemo(() => filterOptions(rows), [rows]);
  const found = useMemo(() => sortRows(filterRows(rows, library, filters), library, sort), [rows, library, filters, sort]);
  const failed = (listings ?? []).filter((l) => l.problem);
  const broken = rows.filter((row) => (library.get(row.key)?.errors.length ?? 0) > 0).length;

  if (listings === null) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Lendo os projetos.
      </p>
    );
  }
  if (listings.length === 0) {
    return (
      <Section title="Nenhum projeto informado" hint="Informe a pasta de um projeto do TestComplete para ver os cenários dele.">
        <button type="button" onClick={onConfigure} className={BUTTON_CLASS}>
          Abrir Configurações
        </button>
      </Section>
    );
  }
  const count = plural(rows.length, 'cenário', 'cenários');
  const hint = [
    found.length === rows.length ? count : `${found.length} de ${count}`,
    broken > 0 ? `${broken} com erro` : '',
    reading ? 'lendo os detalhes' : ''
  ].filter(Boolean);
  return (
    <Section
      title="Cenários do plano de testes"
      hint={hint.join(' · ')}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {route.selected.length > 0 && (
            <>
              <button type="button" onClick={route.show} className={BUTTON_CLASS}>
                <ListChecks className="w-3.5 h-3.5" /> Ver selecionados ({route.selected.length})
              </button>
              <button type="button" onClick={route.clear} className={BUTTON_CLASS}>
                Limpar seleção
              </button>
            </>
          )}
          <button type="button" onClick={onReload} disabled={loading} className={BUTTON_CLASS}>
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Ler as pastas de novo
          </button>
        </div>
      }
    >
      {failed.length > 0 && (
        <p role="alert" className="mb-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground">
          {failed.map((l) => `${l.routine}: ${l.problem}`).join(' ')}{' '}
          <button type="button" onClick={onConfigure} className="underline cursor-pointer">
            Abrir Configurações
          </button>
        </p>
      )}
      <LibraryFilterBar filters={filters} options={options} onChange={onFiltersChange} />
      <ScenarioTable rows={found.slice(0, MAX_ROWS)} library={library} selected={route.selected} sort={sort} onSort={setSort} onToggle={route.toggle} onOpen={onOpen} />
      {found.length > MAX_ROWS && <p className="text-xs text-muted-foreground mt-2">Mostrando os primeiros {MAX_ROWS}. Refine a busca para ver os outros.</p>}
      {found.length === 0 && rows.length > 0 && <p className="text-xs text-muted-foreground mt-2">Nenhum cenário com esses filtros.</p>}
    </Section>
  );
};
