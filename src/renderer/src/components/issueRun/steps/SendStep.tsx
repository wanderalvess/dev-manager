import React from 'react';
import { AlertTriangle, Loader2, Send } from 'lucide-react';
import { RESULT_LABEL } from '../../../../../shared/evidenceTypes';
import { zephyrNeedsResend } from '../../../../../shared/issueRun';
import type { IssueRunStepProps } from '../stepProps';
import { StepFooter } from '../StepFooter';
import { useIssueRunSend } from '../../../hooks/issueRun/useIssueRunSend';
import { VERDICT_TONE, allProblems, overallVerdict, sendAllLabel } from '../../../utils/issueRunSend';
import { SummaryTable } from '../send/SummaryTable';
import { ZephyrCard } from '../send/ZephyrCard';
import { JiraCard } from '../send/JiraCard';
import { StatusChip } from '../send/sendUi';

const CHIP = 'inline-flex items-center h-6 px-2.5 rounded-full border border-border bg-muted text-xs font-medium text-foreground whitespace-nowrap';

/** Etapa 5: confere o que vai ser gravado e envia ao Zephyr e ao Jira. Depois de enviado por completo, vira leitura. */
export const SendStep: React.FC<IssueRunStepProps> = ({ run, onRunChange, onBack }) => {
  const { preview, loading, sending, error, send } = useIssueRunSend(run, onRunChange);
  const done = run.zephyr.status === 'sent' && !zephyrNeedsResend(run.zephyr) && run.jira.status === 'sent';
  const busy = sending !== null;
  const problems = preview && !preview.canSend && !done ? allProblems(preview) : [];

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-foreground mr-2">Resumo do teste</h2>
          {run.version && <span className={CHIP}>Versão {run.version.version}</span>}
          {preview && <StatusChip tone={VERDICT_TONE[overallVerdict(preview.cases)]} label={`Resultado: ${RESULT_LABEL[overallVerdict(preview.cases)]}`} />}
        </div>

        {error && (
          <p role="alert" className="rounded-[10px] border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-foreground whitespace-pre-wrap break-words select-text">
            {error}
          </p>
        )}

        {loading && !preview && (
          <p className="text-sm text-muted-foreground flex items-center gap-2" role="status">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Conferindo o que será enviado…
          </p>
        )}

        {problems.length > 0 && (
          <div role="alert" className="rounded-[10px] border border-warning/30 bg-warning/5 px-4 py-3 space-y-1.5">
            <p className="text-sm font-medium text-foreground flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-warning" aria-hidden="true" /> Ainda não dá para enviar
            </p>
            <ul className="text-sm text-foreground list-disc pl-6 space-y-0.5">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}

        {preview && (
          <>
            <SummaryTable cases={preview.cases} />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ZephyrCard run={run} preview={preview} busy={busy} onResend={() => void send('zephyr')} />
              <JiraCard run={run} preview={preview} busy={busy} onResend={() => void send('jira')} />
            </div>
          </>
        )}
        {done && <p className="text-sm text-success">Tudo enviado. Esta tela agora é só de consulta.</p>}
      </div>
      <StepFooter
        onBack={onBack}
        backLabel="Voltar à execução"
        hint={done ? undefined : 'Pede confirmação antes de gravar no Zephyr e no Jira.'}
        nextLabel={done ? undefined : sending === 'both' ? 'Enviando…' : sendAllLabel(run.zephyr.status, run.jira.status)}
        nextIcon={sending === 'both' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        onNext={() => void send('both')}
        nextDisabled={busy || loading || !preview?.canSend}
      />
    </>
  );
};
