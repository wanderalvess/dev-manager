import React from 'react';
import { AlertCircle } from 'lucide-react';
import { useIssueRun } from '../hooks/issueRun/useIssueRun';
import { IssueRunHeader } from '../components/issueRun/IssueRunHeader';
import { IssueRunStepper } from '../components/issueRun/IssueRunStepper';
import { IssueStart } from '../components/issueRun/IssueStart';
import { IssueStep } from '../components/issueRun/steps/IssueStep';
import { VersionStep } from '../components/issueRun/steps/VersionStep';
import { CasesStep } from '../components/issueRun/steps/CasesStep';
import { RunStep } from '../components/issueRun/steps/RunStep';
import { SendStep } from '../components/issueRun/steps/SendStep';
import type { IssueRun, IssueRunStage } from '../../../shared/issueRun';
import type { IssueRunStepProps } from '../components/issueRun/stepProps';

const STEPS: Record<IssueRunStage, React.FC<IssueRunStepProps>> = {
  issue: IssueStep,
  version: VersionStep,
  cases: CasesStep,
  run: RunStep,
  send: SendStep
};

interface IssueRunPageProps {
  isActive?: boolean;
  onOpenAzureSettings?: () => void;
  onOpenTokenSettings?: () => void;
  onGenerateTdnDoc?: (issueKey: string) => void;
  settingsVersion?: number;
}

/** Fluxo guiado Issue → Versão → Casos → Execução → Envio. Fica montada ao trocar de aba, então guarda o fluxo aberto. */
export const IssueRunPage: React.FC<IssueRunPageProps> = ({ isActive = true, onOpenAzureSettings, onOpenTokenSettings, onGenerateTdnDoc, settingsVersion }) => {
  const { run, setRun, list, listError, refreshList, busy, error, setError, create, open, remove, leave, next, back } = useIssueRun(isActive);

  const changeRun = (updated: IssueRun) => {
    setError(null);
    setRun(updated);
  };
  const Step = run ? STEPS[run.stage] : null;

  return (
    <div className="h-full w-full min-h-0 flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4 bg-background">
      <IssueRunHeader run={run} onLeave={leave} />
      {error && (
        <div role="alert" className="shrink-0 px-4 py-2.5 rounded-xl border border-danger/40 bg-danger/10 text-sm text-danger flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
          <span className="whitespace-pre-wrap break-words">{error}</span>
        </div>
      )}
      {run && Step ? (
        <>
          <IssueRunStepper run={run} />
          <Step
            key={run.stage}
            run={run}
            onRunChange={changeRun}
            onBack={run.stage === 'issue' ? undefined : back}
            onNext={next}
            onOpenAzureSettings={onOpenAzureSettings}
            onOpenTokenSettings={onOpenTokenSettings}
            onGenerateTdnDoc={onGenerateTdnDoc}
            settingsVersion={settingsVersion}
          />
        </>
      ) : (
        <IssueStart list={list} listError={listError} onReloadList={refreshList} busy={busy} onCreate={create} onOpen={open} onDelete={remove} />
      )}
    </div>
  );
};
