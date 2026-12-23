import React, { useMemo } from 'react';
import { Loader2, RefreshCw, Search } from 'lucide-react';
import type { TestCompleteProjectListing } from '../../../../../shared/testCompleteProjectTypes';
import { plural } from '../../../../../shared/testCompleteText';
import { scenarioRows, searchScenarios } from '../../../utils/testCompleteStepView';
import type { ScenarioRow } from '../../../utils/testCompleteStepView';
import { BUTTON_CLASS, LONG_TEXT_CLASS, Section, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';

/** Desenhar milhares de linhas trava a digitação da busca. */
const MAX_ROWS = 300;

interface Props {
  listings: TestCompleteProjectListing[] | null;
  loading: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  onOpen: (row: ScenarioRow) => void;
  onReload: () => void;
  onConfigure: () => void;
}

export const ScenarioList: React.FC<Props> = ({ listings, loading, query, onQueryChange, onOpen, onReload, onConfigure }) => {
  const rows = useMemo(() => scenarioRows(listings ?? []), [listings]);
  const found = useMemo(() => searchScenarios(rows, query), [rows, query]);
  const failed = (listings ?? []).filter((l) => l.problem);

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
  return (
    <Section
      title="Cenários do plano de testes"
      hint={found.length === rows.length ? plural(rows.length, 'cenário', 'cenários') : `${found.length} de ${plural(rows.length, 'cenário', 'cenários')}`}
      actions={
        <button type="button" onClick={onReload} disabled={loading} className={BUTTON_CLASS}>
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Ler as pastas de novo
        </button>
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
      <label className="relative block mb-3">
        <span className="sr-only">Buscar cenário</span>
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Buscar por número, nome, pasta do plano, rotina ou procedimento"
          className="w-full h-9 pl-9 pr-3 rounded-[8px] border border-border bg-background text-sm text-foreground"
        />
      </label>
      <div className="overflow-x-auto">
        <table className={TABLE_CLASS}>
          <thead>
            <tr>
              <th className={TH_CLASS}>Cenário</th>
              <th className={TH_CLASS}>Rotina e projeto</th>
              <th className={TH_CLASS}>Procedimento</th>
            </tr>
          </thead>
          <tbody>
            {found.slice(0, MAX_ROWS).map((row) => (
              <tr key={row.key} className="hover:bg-muted/50">
                <td className={`${TD_CLASS} ${LONG_TEXT_CLASS}`}>
                  <button
                    type="button"
                    disabled={row.scenario.problem !== null}
                    onClick={() => onOpen(row)}
                    className="text-left font-semibold text-foreground hover:underline cursor-pointer disabled:cursor-default disabled:no-underline"
                  >
                    {row.scenario.name}
                  </button>
                  {!row.scenario.enabled && <span className="ml-2 px-1.5 rounded-full bg-muted text-muted-foreground">desabilitado</span>}
                  <span className="block text-muted-foreground">{row.scenario.folders.join(' › ')}</span>
                  {row.scenario.problem && <span className="block text-warning">Sem passo a passo: {row.scenario.problem}.</span>}
                </td>
                <td className={`${TD_CLASS} ${LONG_TEXT_CLASS}`}>
                  <span className="text-foreground">{row.routine}</span>
                  <span className="block text-muted-foreground">{row.project}</span>
                </td>
                <td className={`${TD_CLASS} ${LONG_TEXT_CLASS} text-muted-foreground`}>
                  {row.scenario.unit ? `${row.scenario.unit}.` : ''}
                  {row.scenario.procedure}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {found.length > MAX_ROWS && <p className="text-xs text-muted-foreground mt-2">Mostrando os primeiros {MAX_ROWS}. Refine a busca para ver os outros.</p>}
      {found.length === 0 && rows.length > 0 && <p className="text-xs text-muted-foreground mt-2">Nenhum cenário com essa busca.</p>}
    </Section>
  );
};
