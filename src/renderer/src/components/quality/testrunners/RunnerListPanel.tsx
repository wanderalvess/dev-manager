import React from 'react';
import { Plus, Terminal } from 'lucide-react';
import {
  TestRunnerConfig,
  DEFAULT_TEST_RUNNER_PRESETS,
  TestRunnerPreset
} from '../../../../../shared/types';
import { TYPE_ICONS } from './testRunnerTypeVisuals';
import { RunnerCard } from './RunnerCard';
import { getPresetShortLabel } from '../../../utils/testRunnersUtils';
import { EmptyState, LoadState, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import { SECTION_TITLE_CLASS } from '../../ui/PageHeader';

interface RunnerListPanelProps {
  runners: TestRunnerConfig[];
  loading: boolean;
  loadError: string | null;
  onRetry: () => void;
  runningRunnerId: string | null;
  onCreate: () => void;
  onAddPreset: (preset: TestRunnerPreset) => void;
  onExecute: (runner: TestRunnerConfig) => void;
  onEdit: (runner: TestRunnerConfig) => void;
  onDelete: (id: string, name: string) => void;
}

export const RunnerListPanel: React.FC<RunnerListPanelProps> = ({
  runners,
  loading,
  loadError,
  onRetry,
  runningRunnerId,
  onCreate,
  onAddPreset,
  onExecute,
  onEdit,
  onDelete
}) => (
  <section className="w-full md:w-5/12 xl:w-4/12 md:min-w-[360px] min-h-0 rounded-xl border border-border flex flex-col overflow-hidden bg-card">
    <div className="px-3 py-2.5 border-b border-border flex items-center justify-between gap-3 shrink-0">
      <h2 className={SECTION_TITLE_CLASS}>{loadError ? 'Runners' : `Runners (${runners.length})`}</h2>
      <button type="button" onClick={onCreate} disabled={!!loadError} className={UI_PRIMARY_BUTTON_CLASS}>
        <Plus className="w-3.5 h-3.5" />
        Novo runner
      </button>
    </div>

    {!loadError && (
      <div className="px-3 py-2.5 border-b border-border shrink-0">
        <p className="text-xs text-muted-foreground mb-2">Modelos rápidos</p>
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_TEST_RUNNER_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => onAddPreset(preset)}
              className="px-2 h-7 rounded-md bg-background hover:bg-muted border border-border text-xs text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
              title={preset.description}
            >
              {TYPE_ICONS[preset.type]}
              <span className="truncate max-w-[160px]">{getPresetShortLabel(preset)}</span>
            </button>
          ))}
        </div>
      </div>
    )}

    <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
      <LoadState
        loading={loading}
        error={loadError}
        errorTitle="Não foi possível carregar os runners"
        onRetry={onRetry}
        isEmpty={runners.length === 0}
        empty={<EmptyState icon={Terminal} title="Nenhum runner cadastrado" description="Comece por um dos modelos rápidos acima ou crie um do zero." />}
      >
        {runners.map((runner) => (
          <RunnerCard
            key={runner.id}
            runner={runner}
            runningRunnerId={runningRunnerId}
            onExecute={onExecute}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </LoadState>
    </div>
  </section>
);
