import React, { useMemo, useState } from 'react';
import { compareRuns } from '../../../../../shared/testCompleteCompare';
import type { TestCompleteRun, TestCompleteScenario } from '../../../../../shared/testCompleteTypes';
import { formatStart, plural } from '../../../../../shared/testCompleteText';
import { LONG_TEXT_CLASS, Section, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';
import { FieldChips } from './CausesPanel';
import { StatusChip } from './StatusBars';

const ScenarioList: React.FC<{ title: string; items: TestCompleteScenario[] }> = ({ title, items }) =>
  items.length === 0 ? null : (
    <details className="text-xs">
      <summary className="cursor-pointer text-foreground font-medium">{title} ({items.length})</summary>
      <ul className="mt-1 pl-4 list-disc text-muted-foreground max-h-48 overflow-y-auto">
        {items.map((s, i) => <li key={i} className="break-words">{[...s.areas, s.name].join(' › ')}</li>)}
      </ul>
    </details>
  );

/** O que mudou entre duas execuções seguidas; começa pelo par mais novo. */
export const ChangesPanel: React.FC<{ runs: TestCompleteRun[] }> = ({ runs }) => {
  const [pair, setPair] = useState(runs.length - 1);
  const diff = useMemo(() => compareRuns(runs[pair - 1], runs[pair]), [runs, pair]);
  const count = (status: string) => diff.changed.filter((c) => c.after === status).length;
  const summary = [
    { value: count('failed'), label: 'passaram a falhar' },
    { value: count('passed'), label: 'passaram a aprovar' },
    { value: count('warning'), label: 'passaram a alerta' },
    ...(count('other') > 0 ? [{ value: count('other'), label: 'com status desconhecido' }] : []),
    { value: diff.sameResult, label: 'sem mudança' },
    { value: diff.added.length, label: diff.added.length === 1 ? 'novo' : 'novos' },
    { value: diff.removed.length, label: diff.removed.length === 1 ? 'retirado' : 'retirados' }
  ];
  return (
    <Section
      title="O que mudou"
      hint={`${formatStart(runs[pair - 1].startedAt)} → ${formatStart(runs[pair].startedAt)}`}
      actions={
        runs.length > 2 && (
          <select
            value={pair}
            onChange={(e) => setPair(Number(e.target.value))}
            aria-label="Par de execuções comparado"
            className="h-8 px-2 rounded-[8px] border border-input bg-background text-xs text-foreground"
          >
            {runs.slice(1).map((run, i) => (
              <option key={i} value={i + 1}>{`${formatStart(runs[i].startedAt, false)} → ${formatStart(run.startedAt, false)}`}</option>
            )).reverse()}
          </select>
        )
      }
    >
      <div className="space-y-3">
        <dl className="flex flex-wrap gap-x-6 gap-y-2">
          {summary.map(({ value, label }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-lg font-bold text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
        {diff.changed.length > 0 && (
          <div className="max-h-80 overflow-auto rounded-lg border border-border">
            <table className={TABLE_CLASS}>
              <thead className="bg-muted sticky top-0">
                <tr>{['Cenário', 'Antes', 'Depois'].map((title) => <th key={title} scope="col" className={TH_CLASS}>{title}</th>)}</tr>
              </thead>
              <tbody>
                {[...diff.changed].sort((a, b) => Number(b.after === 'failed') - Number(a.after === 'failed')).map((c, i) => (
                  <tr key={i}>
                    <td className={`${TD_CLASS} ${LONG_TEXT_CLASS}`}>
                      <span className="text-foreground">{c.name}</span>
                      <span className="block text-muted-foreground">{c.areas.join(' › ')}</span>
                    </td>
                    <td className={TD_CLASS}><StatusChip status={c.before} /></td>
                    <td className={TD_CLASS}><StatusChip status={c.after} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(diff.newFields.length > 0 || diff.goneFields.length > 0) && (
          <div className="space-y-1.5 text-xs text-muted-foreground">
            {diff.newFields.length > 0 && <p>Campos que passaram a divergir: <FieldChips fields={diff.newFields} /></p>}
            {diff.goneFields.length > 0 && <p>Campos que deixaram de divergir: <FieldChips fields={diff.goneFields} /></p>}
          </div>
        )}
        <ScenarioList title="Cenários novos" items={diff.added} />
        <ScenarioList title="Cenários retirados" items={diff.removed} />
        {diff.ambiguous.length > 0 && (
          <details className="text-xs">
            <summary className="cursor-pointer text-foreground font-medium">
              {plural(diff.ambiguous.length, 'nome repetido na mesma área não foi comparado', 'nomes repetidos na mesma área não foram comparados')}
            </summary>
            <p className="mt-1 text-muted-foreground">Com o mesmo nome e a mesma área, não dá para saber qual cenário virou qual. Renomeie-os na suíte para acompanhar.</p>
            <ul className="mt-1 pl-4 list-disc text-muted-foreground max-h-48 overflow-y-auto">
              {diff.ambiguous.map((a, i) => <li key={i} className="break-words">{[...a.areas, a.name].join(' › ')}</li>)}
            </ul>
          </details>
        )}
      </div>
    </Section>
  );
};
