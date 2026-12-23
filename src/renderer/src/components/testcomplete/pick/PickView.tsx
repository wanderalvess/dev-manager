import React from 'react';
import { AlertTriangle, FileBarChart, Loader2 } from 'lucide-react';
import type { useTestCompleteLogs } from '../../../hooks/testcomplete/useTestCompleteLogs';
import { plural } from '../../../../../shared/testCompleteText';
import { sortByLogStart } from '../../../utils/testCompleteView';
import { PRIMARY_BUTTON_CLASS, Section } from '../Section';
import { LogPicker } from './LogPicker';
import { LogTable } from './LogTable';
import { PickerGuide } from './PickerGuide';
import { RecentResults } from './RecentResults';

/** Suítes diferentes não bloqueiam: quem escolheu pode ter um motivo, e o aviso basta. */
export const SuiteWarning: React.FC<{ suites: string[] }> = ({ suites }) =>
  suites.length < 2 ? null : (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground">
      <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0 mt-px" />
      <span>Os logs são de suítes diferentes ({suites.join(', ')}). A comparação entre elas pode não fazer sentido.</span>
    </p>
  );

export const PickView: React.FC<{ logs: ReturnType<typeof useTestCompleteLogs> }> = ({ logs }) => {
  const ready = logs.rows.flatMap((row) => (row.check?.log ? [row.check.log] : []));
  const reading = logs.rows.some((row) => !row.check);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
      <div className="space-y-4 min-w-0">
        <LogPicker onChooseFiles={logs.chooseFiles} onChooseFolder={logs.chooseFolder} onDrop={logs.drop} />
        {logs.rows.length > 0 && (
          <Section title="Logs escolhidos" hint={plural(logs.rows.length, 'arquivo', 'arquivos')}>
            <div className="space-y-3">
              <LogTable rows={sortByLogStart(logs.rows)} onRemove={logs.remove} />
              <SuiteWarning suites={[...new Set(ready.map((log) => log.suite))].sort()} />
              <div className="flex items-center justify-end gap-3">
                {reading && <span className="text-xs text-muted-foreground">Aguarde a leitura dos arquivos.</span>}
                <button type="button" onClick={logs.analyze} disabled={reading || logs.analyzing || ready.length === 0} className={PRIMARY_BUTTON_CLASS}>
                  {logs.analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileBarChart className="w-4 h-4" />}
                  {ready.length > 1 ? 'Comparar execuções' : 'Analisar execução'}
                </button>
              </div>
            </div>
          </Section>
        )}
        <RecentResults onOpen={logs.showResult} />
      </div>
      <PickerGuide />
    </div>
  );
};
