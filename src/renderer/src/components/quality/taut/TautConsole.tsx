import React from 'react';
import type { TestExecutionResult } from '../../../../../shared/types';
import { ExecutionConsole } from '../../console/ExecutionConsole';
import { ExecutionSummary } from '../../console/ExecutionSummary';
import { SECTION_TITLE_CLASS } from '../../ui/PageHeader';

interface TautConsoleProps {
  isRunning: boolean;
  activeOutput: string;
  lastExecutionResult: TestExecutionResult | null;
  onClear: () => void;
}

export const TautConsole: React.FC<TautConsoleProps> = ({ isRunning, activeOutput, lastExecutionResult, onClear }) => (
  <ExecutionConsole
    className="lg:col-span-7 h-[max(520px,calc(100vh-16rem))]"
    heading={<h2 className={SECTION_TITLE_CLASS}>Console</h2>}
    output={activeOutput}
    live={isRunning}
    onClear={onClear}
    summary={lastExecutionResult ? <ExecutionSummary result={lastExecutionResult} /> : undefined}
    empty={'Escolha as tags ou os arquivos e clique em "Rodar sem abrir janela".'}
  />
);
