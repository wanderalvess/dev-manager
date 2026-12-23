import React from 'react';
import type { useMachineValues } from '../../../hooks/testcomplete/useMachineValues';
import { LONG_TEXT_CLASS, Section } from '../Section';

interface Props {
  needed: string[];
  machine: ReturnType<typeof useMachineValues>;
}

export const MachineValues: React.FC<Props> = ({ needed, machine }) => {
  if (needed.length === 0) return null;
  return (
    <Section title="Valores da sua máquina" hint="A automação calcula na hora. O que você digitar preenche os SQLs desta página.">
      <div className="space-y-2">
        {needed.map((name) => (
          <label key={name} className="flex flex-col gap-1 text-xs text-muted-foreground">
            <span className={`font-mono ${LONG_TEXT_CLASS}`}>&lt;{name}&gt;</span>
            <input
              value={machine.values.get(name) ?? ''}
              onChange={(e) => machine.type(name, e.target.value)}
              onBlur={() => machine.commit(name)}
              className="h-8 px-2 rounded-[8px] border border-border bg-background text-xs text-foreground"
            />
          </label>
        ))}
      </div>
    </Section>
  );
};
