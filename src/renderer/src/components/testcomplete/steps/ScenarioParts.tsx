import React from 'react';
import type { TestCompleteScenarioDetail } from '../../../../../shared/testCompleteProjectTypes';
import type { TestCompleteSettings } from '../../../../../shared/testCompleteSettings';
import { useTestCompleteCheck, type HubConnection } from '../../../hooks/testcomplete/useTestCompleteCheck';
import { groupRepeated } from '../../../utils/testCompleteStepView';
import { partAnchor, scenarioParts } from '../../../utils/testCompleteStepParts';
import type { StepTextOptions } from '../../../utils/testCompleteStepText';
import { StepCard } from './StepCard';
import type { RenameField } from './StepSentence';

interface Props {
  detail: TestCompleteScenarioDetail;
  options: StepTextOptions;
  links: TestCompleteSettings['links'];
  hubConnections: HubConnection[];
  technical: boolean;
  onRename: RenameField;
  anchorPrefix: string;
}

export const ScenarioParts: React.FC<Props> = ({ detail, options, links, hubConnections, technical, onRename, anchorPrefix }) => {
  const { connections, result } = detail;
  const checkOf = useTestCompleteCheck({ detail, values: options.values, links, hubConnections });
  return (
    <>
      {scenarioParts(result.steps).map(({ part, title, hint, steps: inPart }, i) => (
        <section key={title} id={partAnchor(anchorPrefix, part)} aria-label={title} className="scroll-mt-2">
          <h3 className="text-sm font-bold text-foreground">{part === null ? title : `${i + 1}. ${title}`}</h3>
          <p className={`text-xs mb-2 ${part === 'restore' || part === null ? 'text-warning' : 'text-muted-foreground'}`}>{hint}</p>
          <ul className="space-y-2">
            {groupRepeated(inPart, options).map((group) => (
              <StepCard
                key={group.step.number}
                group={group}
                options={options}
                connections={connections}
                technical={technical}
                onRename={onRename}
                checkOf={checkOf}
              />
            ))}
          </ul>
        </section>
      ))}
      {result.steps.length === 0 && <p className="text-sm text-muted-foreground">O Hub não encontrou passos neste cenário.</p>}
    </>
  );
};
