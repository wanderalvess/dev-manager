import React from 'react';
import type { CheckRunner } from '../../../hooks/testcomplete/useTestCompleteCheck';
import type { TestCompleteConnection } from '../../../../../shared/testCompleteProjectTypes';
import { plural } from '../../../../../shared/testCompleteText';
import { showUnknowns } from '../../../../../shared/testCompleteUnknown';
import { describeAction, suggestFieldName } from '../../../utils/testCompleteStepText';
import type { StepTextOptions } from '../../../utils/testCompleteStepText';
import type { StepGroup } from '../../../utils/testCompleteStepView';
import { LONG_TEXT_CLASS, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';
import { ExpectedValues } from './ExpectedValues';
import { Notices } from './Notices';
import { QueryBlock } from './QueryBlock';
import { Sentence } from './StepSentence';
import type { RenameField } from './StepSentence';

interface Props {
  group: StepGroup;
  options: StepTextOptions;
  connections: TestCompleteConnection[];
  technical: boolean;
  onRename: RenameField;
  checkOf: CheckRunner;
}

export const StepCard: React.FC<Props> = ({ group, options, connections, technical, onRename, checkOf }) => {
  const { step, last, count, varying, columns, rows } = group;
  const args = step.args.map((a) => `${a.name}: ${showUnknowns(a.value)}`).join(', ');
  return (
    <li className="rounded-xl border border-border bg-card p-3 min-w-0">
      <h3 className="flex items-baseline gap-2 text-sm font-semibold text-foreground">
        <span className="text-muted-foreground tabular-nums">{last === step.number ? step.number : `${step.number}-${last}`}</span>
        <span className={LONG_TEXT_CLASS}>{suggestFieldName(step.procedure) ?? step.procedure}</span>
        {count > 1 && <span className="text-xs font-normal text-muted-foreground">{plural(count, 'vez', 'vezes')}</span>}
      </h3>
      <div className="mt-2 space-y-2">
        {step.actions.length > 0 && (
          <ul className="list-disc pl-4 space-y-1">
            {step.actions.map((action, i) => (
              <Sentence key={i} line={describeAction(action, options, varying.includes(i))} onRename={onRename} />
            ))}
          </ul>
        )}
        {rows.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className={TABLE_CLASS}>
              <thead>
                <tr>
                  <th className={TH_CLASS}>Item</th>
                  {columns.map((column, c) => (
                    <th key={c} className={TH_CLASS}>
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, r) => (
                  <tr key={r}>
                    <td className={`${TD_CLASS} tabular-nums`}>{r + 1}</td>
                    {row.map((cell, c) => (
                      <td key={c} className={`${TD_CLASS} ${LONG_TEXT_CLASS} text-foreground`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {step.queries.map((query, i) => (
          <QueryBlock key={i} query={query} connections={connections} values={options.values} check={checkOf(step, i)} />
        ))}
        {step.expected.map((table) => (
          <ExpectedValues key={`${table.file} ${table.sheet}`} table={table} values={options.values} />
        ))}
        <Notices notices={step.notices} />
        {technical && (
          <p className={`text-2xs font-mono text-muted-foreground ${LONG_TEXT_CLASS}`}>
            {step.unit}.{step.procedure}({args}) · {step.file}, linha {step.line}
          </p>
        )}
      </div>
    </li>
  );
};
