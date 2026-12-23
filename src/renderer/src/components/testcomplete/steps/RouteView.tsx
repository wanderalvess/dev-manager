import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Download, Loader2, RefreshCw, X } from 'lucide-react';
import type { TestCompleteSettings } from '../../../../../shared/testCompleteSettings';
import { plural } from '../../../../../shared/testCompleteText';
import { useMachineValues } from '../../../hooks/testcomplete/useMachineValues';
import type { HubConnection } from '../../../hooks/testcomplete/useTestCompleteCheck';
import type { useTestCompleteRoute } from '../../../hooks/testcomplete/useTestCompleteRoute';
import { scrollToAnchor } from '../../../utils/testCompleteStepParts';
import { neededValues } from '../../../utils/testCompleteStepView';
import type { ScenarioRow } from '../../../utils/testCompleteStepView';
import { BUTTON_CLASS, LONG_TEXT_CLASS, Section } from '../Section';
import { MachineValues } from './MachineValues';
import { Notices } from './Notices';
import { ScenarioParts } from './ScenarioParts';
import { StepExportDialog } from './StepExportDialog';
import type { RenameField } from './StepSentence';

const ICON_BUTTON = 'p-1 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer disabled:opacity-30 disabled:cursor-default';

interface Props {
  route: ReturnType<typeof useTestCompleteRoute>;
  /** Para dar nome aos cenários enquanto são lidos e aos que falharam. */
  rows: ScenarioRow[];
  settings: TestCompleteSettings;
  hubConnections: HubConnection[];
  onRename: RenameField;
  onSaveValues: (values: Record<string, string>) => void;
}

/** Os cenários marcados, um abaixo do outro, na ordem escolhida. */
export const RouteView: React.FC<Props> = ({ route, rows, settings, hubConnections, onRename, onSaveValues }) => {
  const [technical, setTechnical] = useState(false);
  const [exporting, setExporting] = useState(false);
  const machine = useMachineValues(settings.values, onSaveValues);
  const options = { fieldNames: settings.fieldNames, values: machine.values };
  const names = useMemo(() => new Map(rows.map((row) => [row.key, `${row.scenario.name} · ${row.routine}`])), [rows]);
  const needed = useMemo(() => neededValues([...(route.items?.values() ?? [])].flatMap((item) => item.detail?.result.steps ?? [])), [route.items]);
  const nameOf = (key: string) => names.get(key) ?? route.items?.get(key)?.detail?.scenario.name ?? 'Cenário que não está mais no plano';
  const anchor = (key: string) => `testcomplete-roteiro-${route.selected.indexOf(key)}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={route.close} className={BUTTON_CLASS}>
          <ArrowLeft className="w-3.5 h-3.5" /> Cenários
        </button>
        <h2 className="flex-1 text-base font-bold text-foreground">Roteiro · {plural(route.selected.length, 'cenário', 'cenários')}</h2>
        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer h-8">
          <input type="checkbox" checked={technical} onChange={(e) => setTechnical(e.target.checked)} /> Mostrar detalhes técnicos
        </label>
        <button type="button" onClick={route.reload} className={BUTTON_CLASS} title="Lê os arquivos dos projetos de novo">
          <RefreshCw className="w-3.5 h-3.5" /> Atualizar
        </button>
        <button type="button" onClick={() => setExporting(true)} disabled={!route.items || route.selected.length === 0} className={BUTTON_CLASS}>
          <Download className="w-3.5 h-3.5" /> Exportar
        </button>
      </div>
      {exporting && (
        <StepExportDialog
          items={route.selected.map((key) => ({ name: nameOf(key), detail: route.items?.get(key)?.detail ?? null, error: route.items?.get(key)?.error ?? null }))}
          options={{ ...options, technical }}
          onClose={() => setExporting(false)}
        />
      )}
      {route.error && (
        <p role="alert" className="text-sm rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-foreground">
          {route.error}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
        <div className="space-y-8 min-w-0 order-2 lg:order-1">
          {!route.items && !route.error && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" /> Lendo os cenários.
            </p>
          )}
          {route.items &&
            route.selected.map((key, i) => {
              const item = route.items?.get(key);
              return (
                <article key={key} id={anchor(key)} className="space-y-3 scroll-mt-2">
                  <header className="border-b border-border pb-1">
                    <h2 className={`text-base font-bold text-foreground ${LONG_TEXT_CLASS}`}>
                      {i + 1}º · {item?.detail?.scenario.name ?? nameOf(key)}
                    </h2>
                    {item?.detail && (
                      <p className={`text-xs text-muted-foreground ${LONG_TEXT_CLASS}`}>{[item.detail.routine, ...item.detail.scenario.folders].join(' › ')}</p>
                    )}
                  </header>
                  {item?.detail ? (
                    <>
                      <Notices notices={item.detail.result.notices} />
                      <ScenarioParts
                        detail={item.detail}
                        links={settings.links}
                        hubConnections={hubConnections}
                        options={options}
                        technical={technical}
                        onRename={onRename}
                        anchorPrefix={anchor(key)}
                      />
                    </>
                  ) : (
                    <p className="text-sm text-warning">{item?.error ?? 'Marcado depois que o roteiro foi montado. Clique em Atualizar.'}</p>
                  )}
                </article>
              );
            })}
        </div>
        <aside className="space-y-3 order-1 lg:order-2 lg:sticky lg:top-0">
          <Section title="Ordem do roteiro">
            <ol className="space-y-1 text-xs">
              {route.selected.map((key, i) => (
                <li key={key} className="flex items-center gap-1">
                  <button type="button" className={`flex-1 min-w-0 text-left text-primary hover:underline cursor-pointer ${LONG_TEXT_CLASS}`} onClick={() => scrollToAnchor(anchor(key))}>
                    {i + 1}. {nameOf(key)}
                  </button>
                  <button type="button" className={ICON_BUTTON} disabled={i === 0} onClick={() => route.move(key, -1)} aria-label={`Subir ${nameOf(key)}`}>
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" className={ICON_BUTTON} disabled={i === route.selected.length - 1} onClick={() => route.move(key, 1)} aria-label={`Descer ${nameOf(key)}`}>
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" className={ICON_BUTTON} onClick={() => route.toggle(key)} aria-label={`Tirar ${nameOf(key)}`}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ol>
            {route.selected.length === 0 && <p className="text-xs text-muted-foreground">O roteiro está vazio. Volte e marque cenários.</p>}
          </Section>
          <MachineValues needed={needed} machine={machine} />
        </aside>
      </div>
    </div>
  );
};
