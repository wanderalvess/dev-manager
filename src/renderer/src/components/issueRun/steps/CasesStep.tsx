import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { IssueRunStepProps } from '../stepProps';
import { BTN, StepFooter } from '../StepFooter';
import { CasesTable } from '../cases/CasesTable';
import { CycleCard } from '../cases/CycleCard';
import { ManualCases } from '../cases/ManualCases';
import { OpenTokensButton } from '../../ui/OpenTokensButton';
import { casesOutsideCycle, errorText, selectableKeys, selectedCases, startLabel, toggledSelection, withSelection } from '../../../utils/issueRunView';

/** Etapa 3: escolher os casos do Zephyr, confirmar o ciclo e iniciar a execução. */
export const CasesStep: React.FC<IssueRunStepProps> = ({ run, onRunChange, onBack, onOpenTokenSettings, settingsVersion }) => {
  const api = window.electronAPI;
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Falha na busca não é "nenhum caso vinculado"
  const [loadFailed, setLoadFailed] = useState(false);
  const selected = selectedCases(run).length;
  const outside = casesOutsideCycle(run).length;

  const call = async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (err) {
      setError(errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const reload = async () => setLoadFailed(!(await call(async () => onRunChange(await api.issueRunLoadCases(run.id)))));

  useEffect(() => {
    if (run.cases.length === 0) void reload();
    // Só ao entrar: a lista vazia depois de carregar é um estado válido (a issue pode não ter caso vinculado).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.id]);

  // Voltou das Configurações com o token corrigido: refaz só a busca que tinha falhado
  useEffect(() => {
    if (loadFailed) void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsVersion]);

  const select = async (keys: string[]) => {
    const before = run;
    onRunChange({ ...run, cases: withSelection(run.cases, keys) });
    setError(null);
    try {
      onRunChange(await api.issueRunSelectCases(run.id, keys));
    } catch (err) {
      onRunChange(before);
      setError(errorText(err));
    }
  };

  const start = async () => {
    setStarting(true);
    await call(async () => onRunChange(await api.issueRunStart(run.id)));
    setStarting(false);
  };

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_360px] gap-4 content-start">
        <section className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-4 self-start" aria-labelledby="issue-run-cases">
          <div className="flex items-center justify-between gap-3">
            <h2 id="issue-run-cases" className="text-base font-semibold text-foreground">
              Casos de teste vinculados à issue
            </h2>
            {run.cases.length > 0 && (
              <span className="text-sm text-muted-foreground">
                {selected} de {run.cases.length} selecionados
              </span>
            )}
          </div>
          {error && (
            <div role="alert" className="px-3 py-2 rounded-lg border border-danger/40 bg-danger/10 text-sm text-danger whitespace-pre-wrap break-words">
              {error}
              <div>
                <OpenTokensButton message={error} onOpen={onOpenTokenSettings} />
              </div>
            </div>
          )}
          {run.cases.length > 0 ? (
            <CasesTable cases={run.cases} onToggle={(key, checked) => void select(toggledSelection(run.cases, key, checked))} onToggleAll={(checked) => void select(checked ? selectableKeys(run.cases) : [])} />
          ) : busy ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
              <Loader2 className="w-4 h-4 animate-spin" /> Buscando casos no Zephyr...
            </div>
          ) : loadFailed ? (
            <div className="py-4 flex items-center gap-3 text-sm text-muted-foreground">
              <p className="flex-1">Não deu para saber quais casos estão vinculados. Tente de novo ou informe as chaves abaixo.</p>
              <button type="button" onClick={() => void reload()} className={BTN}>
                Tentar de novo
              </button>
            </div>
          ) : (
            <div className="py-6 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Nenhum caso vinculado a esta issue.</p>
              <p>Isso é normal quando os casos não foram ligados à issue no Zephyr. Informe as chaves abaixo.</p>
            </div>
          )}
          <ManualCases busy={busy} defaultOpen={run.cases.length === 0 && !busy} onAdd={(keys) => call(async () => onRunChange(await api.issueRunAddCases(run.id, keys)))} />
        </section>
        <CycleCard
          run={run}
          busy={busy}
          onSaveCycle={(cycleKey) => void call(async () => onRunChange(await api.issueRunUpdate(run.id, { cycleKey })))}
          onRefresh={() => void reload()}
        />
      </div>
      <StepFooter
        onBack={onBack}
        hint={selected === 0 ? 'Marque ao menos um caso.' : outside > 0 ? 'Desmarque os casos fora do ciclo para iniciar.' : undefined}
        nextLabel={starting ? 'Iniciando...' : startLabel(selected)}
        onNext={() => void start()}
        nextDisabled={selected === 0 || outside > 0 || busy}
      />
    </>
  );
};
