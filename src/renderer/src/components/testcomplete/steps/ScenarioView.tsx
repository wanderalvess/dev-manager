import React, { useMemo, useState } from 'react';
import { ArrowLeft, Download, Loader2, RefreshCw } from 'lucide-react';
import type { TestCompleteScenarioDetail } from '../../../../../shared/testCompleteProjectTypes';
import type { TestCompleteSettings } from '../../../../../shared/testCompleteSettings';
import { plural } from '../../../../../shared/testCompleteText';
import { showUnknowns } from '../../../../../shared/testCompleteUnknown';
import { useMachineValues } from '../../../hooks/testcomplete/useMachineValues';
import type { HubConnection } from '../../../hooks/testcomplete/useTestCompleteCheck';
import { partAnchor, scenarioParts, scrollToAnchor } from '../../../utils/testCompleteStepParts';
import { neededValues } from '../../../utils/testCompleteStepView';
import { BUTTON_CLASS, LONG_TEXT_CLASS, Section } from '../Section';
import { MachineValues } from './MachineValues';
import { Notices } from './Notices';
import { ScenarioParts } from './ScenarioParts';
import { StepExportDialog } from './StepExportDialog';
import type { RenameField } from './StepSentence';

const ANCHOR = 'testcomplete';

interface Props {
  detail: TestCompleteScenarioDetail;
  settings: TestCompleteSettings;
  hubConnections: HubConnection[];
  onBack: () => void;
  onReload: () => void;
  onRename: RenameField;
  onSaveValues: (values: Record<string, string>) => void;
}

export const ScenarioView: React.FC<Props> = ({ detail, settings, hubConnections, onBack, onReload, onRename, onSaveValues }) => {
  const [technical, setTechnical] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { scenario, routine, result } = detail;
  const machine = useMachineValues(settings.values, onSaveValues);
  const options = { fieldNames: settings.fieldNames, values: machine.values };
  const needed = useMemo(() => neededValues(result.steps), [result.steps]);
  const parts = scenarioParts(result.steps);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start gap-3">
        <button type="button" onClick={onBack} className={BUTTON_CLASS}>
          <ArrowLeft className="w-3.5 h-3.5" /> Cenários
        </button>
        <div className="flex-1 min-w-0">
          <h2 className={`text-base font-bold text-foreground ${LONG_TEXT_CLASS}`}>{scenario.name}</h2>
          <p className={`text-xs text-muted-foreground ${LONG_TEXT_CLASS}`}>
            {[routine, ...scenario.folders].join(' › ')} · {plural(result.steps.length, 'passo', 'passos')}
            {result.title && result.title !== scenario.name ? ` · na automação: ${showUnknowns(result.title)}` : ''}
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer h-8">
          <input type="checkbox" checked={technical} onChange={(e) => setTechnical(e.target.checked)} /> Mostrar detalhes técnicos
        </label>
        <button type="button" onClick={onReload} className={BUTTON_CLASS} title="Lê os arquivos do projeto de novo">
          <RefreshCw className="w-3.5 h-3.5" /> Atualizar
        </button>
        <button type="button" onClick={() => setExporting(true)} className={BUTTON_CLASS}>
          <Download className="w-3.5 h-3.5" /> Exportar
        </button>
      </div>
      {exporting && (
        <StepExportDialog items={[{ name: scenario.name, detail, error: null }]} options={{ ...options, technical }} onClose={() => setExporting(false)} />
      )}
      <Notices notices={result.notices} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] items-start">
        <div className="space-y-5 min-w-0 order-2 lg:order-1">
          <ScenarioParts
            key={`${detail.projectId} ${scenario.id}`}
            detail={detail}
            options={options}
            links={settings.links}
            hubConnections={hubConnections}
            technical={technical}
            onRename={onRename}
            anchorPrefix={ANCHOR}
          />
        </div>
        <aside className="space-y-3 order-1 lg:order-2 lg:sticky lg:top-0">
          {parts.length > 1 && (
            <Section title="Neste cenário">
              <ol className="space-y-1 text-xs">
                {parts.map(({ part, title, steps }, i) => (
                  <li key={title}>
                    <button type="button" className="text-primary hover:underline cursor-pointer" onClick={() => scrollToAnchor(partAnchor(ANCHOR, part))}>
                      {i + 1}. {title}
                    </button>
                    <span className="text-muted-foreground"> · {plural(steps.length, 'passo', 'passos')}</span>
                  </li>
                ))}
              </ol>
            </Section>
          )}
          <MachineValues needed={needed} machine={machine} />
        </aside>
      </div>
    </div>
  );
};

export const ScenarioLoading: React.FC<{ name: string; error: string | null; onBack: () => void }> = ({ name, error, onBack }) => (
  <div className="space-y-3">
    <button type="button" onClick={onBack} className={BUTTON_CLASS}>
      <ArrowLeft className="w-3.5 h-3.5" /> Cenários
    </button>
    {error ? (
      <p role="alert" className="text-sm rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-foreground">
        {name}: {error}
      </p>
    ) : (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Lendo {name}.
      </p>
    )}
  </div>
);
