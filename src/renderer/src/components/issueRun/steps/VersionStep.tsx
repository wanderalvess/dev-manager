import React, { useMemo } from 'react';
import type { IssueRunStepProps } from '../stepProps';
import { StepFooter } from '../StepFooter';
import { VersionList } from '../version/VersionList';
import { InstallPanel } from '../version/InstallPanel';
import { CompanionList } from '../version/CompanionList';
import { requestConfirm } from '../../ui/confirmService';
import { useCompanionInstall } from '../../../hooks/issueRun/useCompanionInstall';
import { planLines, suggestCompanions } from '../../../utils/issueRunCompanions';
import { useIssueRunVersion } from '../../../hooks/issueRun/useIssueRunVersion';

/** Etapa 2: escolher a versão citada na issue e instalá-la (ou dizer que já está instalada). Nada é instalado sem o clique do QA. */
export const VersionStep: React.FC<IssueRunStepProps> = ({ run, onRunChange, onBack, onNext, onOpenAzureSettings, settingsVersion }) => {
  const v = useIssueRunVersion(run, onRunChange, settingsVersion);
  const companions = useMemo(
    () => suggestCompanions([...v.mentions, ...v.others], v.routineCode, v.targetVersion),
    [v.mentions, v.others, v.routineCode, v.targetVersion]
  );
  const extra = useCompanionInstall(companions, v.loadRoutines);
  const running = v.phase === 'running' || extra.running;
  const canSkip = !running && !v.saving && v.targetVersion !== null;

  // "Já está instalada" encerra a etapa: grava e segue, senão o clique parece não fazer nada
  const skip = async () => {
    if (await v.skip()) onNext?.();
  };

  const confirmPlan = (items: { routine: string; version: string }[]) =>
    requestConfirm({
      title: items.length === 1 ? 'Instalar esta rotina?' : `Instalar ${items.length} rotinas?`,
      message: `${planLines(items, v.routines).join('\n')}\n\nO Hub guarda um backup de cada rotina substituída.`,
      confirmLabel: 'Instalar',
      tone: 'primary'
    });

  const install = async () => {
    if (extra.selected.length === 0 || !v.routineCode || !v.targetVersion) return void v.install();
    if (!(await confirmPlan([{ routine: v.routineCode, version: v.targetVersion }, ...extra.selected]))) return;
    if (await v.install()) await extra.run();
  };

  const installCompanions = async () => {
    if (await confirmPlan(extra.selected)) await extra.run();
  };

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-visible grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_380px] gap-4">
        <section className="rounded-2xl border border-border bg-card p-5 flex flex-col lg:min-h-0">
          <VersionList
            result={v.result}
            mentions={v.mentions}
            others={v.others}
            loading={v.loading}
            pickedKey={v.pickedKey}
            disabled={running}
            onPick={v.pick}
            onReload={() => void v.reload()}
            onOpenSettings={onOpenAzureSettings}
          />
        </section>
        <InstallPanel
          targetVersion={v.targetVersion}
          routineCode={v.routineCode}
          needsRoutine={v.needsRoutine}
          routineInput={v.routineInput}
          onRoutineInput={v.setRoutineInput}
          manualVersion={v.manualVersion}
          manualInvalid={v.manualInvalid}
          onManualVersion={v.changeManual}
          phase={v.phase}
          progress={v.progress}
          installResult={v.installResult}
          error={v.error}
          installedRoutine={v.installedRoutine}
          saved={run.version}
          onInstall={() => void install()}
          installLabel={extra.selected.length > 0 ? `Baixar e instalar ${extra.selected.length + 1} rotinas` : undefined}
          locked={running}
        >
          <CompanionList
            companions={companions}
            checked={extra.checked}
            status={extra.status}
            progress={extra.progress}
            routines={v.routines}
            disabled={running}
            onToggle={extra.toggle}
            onInstall={() => void installCompanions()}
          />
        </InstallPanel>
      </div>
      <StepFooter
        onBack={running ? undefined : onBack}
        extra={
          <button
            type="button"
            disabled={!canSkip}
            onClick={() => void skip()}
            title={v.targetVersion ? undefined : 'Escolha ou digite a versão que está instalada'}
            className="h-10 px-4 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Pular, já está instalada
          </button>
        }
        hint={v.unsavedChoice && !running ? `Instale a ${v.targetVersion} ou use "Pular, já está instalada"` : undefined}
        nextLabel="Continuar para os casos"
        onNext={onNext}
        nextDisabled={!run.version || running || v.unsavedChoice}
      />
    </>
  );
};
