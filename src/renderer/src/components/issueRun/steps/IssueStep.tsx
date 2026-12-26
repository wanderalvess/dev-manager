import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileText, Loader2 } from 'lucide-react';
import type { IssueRunStepProps } from '../stepProps';
import { StepFooter } from '../StepFooter';
import { IssueAccessCard } from './IssueAccessCard';
import { IssueDetails } from './IssueDetails';
import { errorText } from '../../../utils/issueRunView';

const CARD = 'rounded-2xl border border-border bg-card p-5';

const Fact: React.FC<{ value: React.ReactNode; title: string; detail?: string }> = ({ value, title, detail }) => (
  <li className="flex items-start gap-4">
    <span className="w-8 text-2xl font-semibold text-foreground leading-none">{value}</span>
    <div>
      <div className="text-sm font-semibold text-foreground">{title}</div>
      {detail && <div className="text-xs text-muted-foreground">{detail}</div>}
    </div>
  </li>
);

/** Etapa 1: resumo da issue, QA responsável e o que o Hub já sabe dela. */
export const IssueStep: React.FC<IssueRunStepProps> = ({ run, onRunChange, onBack, onNext, onGenerateTdnDoc }) => {
  const api = window.electronAPI;
  const [tester, setTester] = useState(run.tester ?? '');
  const [loadingCases, setLoadingCases] = useState(false);
  const [casesError, setCasesError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const runRef = useRef(run);
  runRef.current = run;

  // Conta os casos vinculados uma vez ao entrar; sem caso a etapa segue normal (a etapa Casos aceita casos à mão).
  useEffect(() => {
    if (run.cases.length > 0) return;
    let cancelled = false;
    setLoadingCases(true);
    api
      .issueRunLoadCases(run.id)
      .then((updated) => {
        if (!cancelled) onRunChange(updated);
      })
      .catch((err) => {
        if (!cancelled) setCasesError(errorText(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingCases(false);
      });
    return () => {
      cancelled = true;
    };
    // Só ao entrar na etapa: depender de `run` repetiria a busca a cada atualização.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.id]);

  const saveTester = async () => {
    const value = tester.trim();
    if (value === (runRef.current.tester ?? '')) return;
    try {
      setSaveError(null);
      onRunChange(await api.issueRunUpdate(run.id, { tester: value }));
    } catch (err) {
      setSaveError(errorText(err));
    }
  };

  const casesCount = run.cases.length;

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_360px] gap-4 content-start">
        <section className={`${CARD} self-start`} aria-label="Resumo da issue">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-semibold text-primary">{run.issueKey}</span>
              {run.issueType && <span className="px-2.5 py-0.5 rounded-full bg-muted text-xs font-medium text-muted-foreground">{run.issueType}</span>}
              {run.issueStatus && <span className="px-2.5 py-0.5 rounded-full bg-warning/15 text-xs font-medium text-warning">{run.issueStatus}</span>}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">Responsável: {run.issueAssignee || 'sem responsável'}</span>
              {onGenerateTdnDoc && (
                <button
                  type="button"
                  onClick={() => onGenerateTdnDoc(run.issueKey)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Gerar documentação TDN
                </button>
              )}
              {run.issueUrl && (
                <button
                  type="button"
                  onClick={() => void window.electronAPI.openExternal(run.issueUrl as string)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir no Jira
                </button>
              )}
            </div>
          </div>
          <h2 className="mt-4 text-lg font-semibold text-foreground">{run.issueSummary || 'Issue sem título'}</h2>
          <IssueDetails run={run} />
          <div className="mt-5 max-w-sm">
            <label htmlFor="issue-run-tester" className="block text-xs font-medium text-muted-foreground mb-1.5">
              Quem vai testar (QA)
            </label>
            <input
              id="issue-run-tester"
              value={tester}
              onChange={(e) => setTester(e.target.value)}
              onBlur={() => void saveTester()}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              placeholder="Seu nome"
              className="w-full h-10 px-3 rounded-[10px] border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {saveError && <p className="mt-1.5 text-xs text-danger">{saveError}</p>}
          </div>
        </section>

        <div className="flex flex-col gap-4 self-start">
          <section className={CARD} aria-labelledby="issue-run-found">
            <h2 id="issue-run-found" className="text-base font-semibold text-foreground mb-4">
              O que o Hub achou para esta issue
            </h2>
            <ul className="flex flex-col gap-4">
              {loadingCases ? (
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" /> Buscando casos no Zephyr...
                </li>
              ) : casesError ? (
                <li className="text-sm text-warning">Não foi possível buscar os casos: {casesError}</li>
              ) : (
                <Fact
                  value={casesCount}
                  title={casesCount === 1 ? 'caso de teste no Zephyr' : 'casos de teste no Zephyr'}
                  detail={casesCount === 0 ? 'Nenhum vinculado: você pode informar à mão na etapa Casos.' : 'vinculados à issue'}
                />
              )}
              {run.cycleKey && <Fact value="1" title="ciclo de teste" detail={run.cycleName ? `${run.cycleKey} · ${run.cycleName}` : run.cycleKey} />}
            </ul>
          </section>
          <IssueAccessCard runId={run.id} />
        </div>
      </div>
      <StepFooter
        onBack={onBack}
        hint="A issue é informada uma vez; as próximas etapas usam o que foi encontrado aqui."
        nextLabel="Continuar para a versão"
        onNext={onNext}
      />
    </>
  );
};
