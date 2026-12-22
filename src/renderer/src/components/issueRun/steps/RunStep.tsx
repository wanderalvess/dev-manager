import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Loader2, X } from 'lucide-react';
import type { IssueRunStepProps } from '../stepProps';
import { BTN, BTN_PRIMARY, StepFooter } from '../StepFooter';
import { BugModal } from '../../evidence/BugModal';
import { RunCaseList } from '../run/RunCaseList';
import { RunCasePanel } from '../run/RunCasePanel';
import { showToast } from '../../ToastHost';
import { requestConfirm } from '../../ui/confirmService';
import { useIssueRunCase } from '../../../hooks/issueRun/useIssueRunCase';
import { hotkeyStepNotice, hotkeyStepTarget } from '../../../utils/issueRunHotkey';
import { imageFilesOf, isTextPasteTarget } from '../../../utils/evidenceImagePaste';
import { casesWithoutEvidence, casesWithoutSteps, neighborCaseKey, pendingHint, pendingStepsTotal, resolveSelectedStep, runnableCases } from '../../../utils/issueRunRun';

// O bug nasce como subtarefa da issue do fluxo, não do caso (a chave do caso, PROJ-T123, não serve de pai).
const bugParentKey = (sessionId: string) => `evidence.bugParent.${sessionId}`;

/** Etapa 4: um caso por vez, com resultado por passo, print por Ctrl+V e bug pelo passo reprovado. */
export const RunStep: React.FC<IssueRunStepProps> = ({ run, onRunChange, onBack, onNext }) => {
  const cases = useMemo(() => runnableCases(run), [run]);
  const [pickedKey, setPickedKey] = useState<string | undefined>(() => (cases.find((c) => (c.summary?.pending ?? 0) > 0) ?? cases[0])?.key);
  const [touchedStepId, setTouchedStepId] = useState<string | undefined>();
  const [bugStepId, setBugStepId] = useState<string | null>(null);

  // Se o caso aberto saiu da lista (releitura do fluxo), cai no primeiro.
  const current = cases.find((c) => c.key === pickedKey) ?? cases[0];
  const ev = useIssueRunCase(run.id, onRunChange, current?.sessionId);
  const { session } = ev;
  const selectedStepId = session ? resolveSelectedStep(session.steps, touchedStepId) : undefined;

  // O andamento vem do fluxo; ao entrar na etapa ele é relido (o QA pode ter mexido nas evidências por fora).
  useEffect(() => {
    void window.electronAPI.issueRunRefresh(run.id).then(onRunChange, () => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.id]);

  const pasteRef = useRef<(file: Blob) => void>(() => undefined);
  pasteRef.current = (file) => {
    if (!selectedStepId || !session || bugStepId) return;
    const position = session.steps.findIndex((s) => s.id === selectedStepId) + 1;
    const replaced = !!session.steps[position - 1]?.screenshot;
    void ev.setStepImage(selectedStepId, file).then((ok) => ok && showToast(`Print ${replaced ? 'substituído' : 'colado'} no passo ${position}.`, 'success'));
  };

  // Ctrl+V da janela, só enquanto a etapa está aberta. Texto colado em campo é edição, não print.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isTextPasteTarget(e.target, e.clipboardData)) return;
      const [file] = imageFilesOf(e.clipboardData);
      if (!file) return;
      e.preventDefault();
      pasteRef.current(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  // Atalho global de captura (Ctrl+Shift+E): o print vai para o passo selecionado, só enquanto a etapa está aberta.
  // O main dá precedência a este destino sobre a sessão ativa da página Evidências, então não há passo duplicado.
  const hotkeyTarget = hotkeyStepTarget(session, current?.sessionId, selectedStepId, !!bugStepId);
  const targetSessionId = hotkeyTarget?.sessionId;
  const targetStepId = hotkeyTarget?.stepId;
  useEffect(() => {
    if (!targetSessionId || !targetStepId) return undefined;
    void window.electronAPI.evidenceSetHotkeyStep(targetSessionId, targetStepId);
    return () => void window.electronAPI.evidenceSetHotkeyStep(null, null);
  }, [targetSessionId, targetStepId]);

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const applyRef = useRef(ev.applySession);
  applyRef.current = ev.applySession;
  useEffect(
    () =>
      window.electronAPI.onEvidenceHotkeyStep((result) => {
        const notice = hotkeyStepNotice(result, sessionRef.current);
        if ('session' in result) applyRef.current(result.session);
        showToast(notice.text, notice.tone);
      }),
    []
  );

  const removeImage = async (stepId: string) => {
    const ok = await requestConfirm({ title: 'Remover o print?', message: 'O passo, o resultado e as provas continuam; só o print sai.', confirmLabel: 'Remover print', tone: 'danger' });
    if (ok) void ev.removeScreenshot(stepId);
  };

  const openBug = (stepId: string) => {
    if (session && !localStorage.getItem(bugParentKey(session.id))) localStorage.setItem(bugParentKey(session.id), run.issueKey);
    setBugStepId(stepId);
  };

  const goTo = (delta: -1 | 1) => {
    const key = neighborCaseKey(cases, current?.key, delta);
    if (key) setPickedKey(key);
  };
  const bugStep = bugStepId && session ? session.steps.find((s) => s.id === bugStepId) : undefined;

  const missing = casesWithoutEvidence(run);
  const pending = pendingStepsTotal(cases);
  const withoutSteps = casesWithoutSteps(cases);
  const blocked = pending > 0 || withoutSteps > 0 || missing.length > 0;
  const nextKey = neighborCaseKey(cases, current?.key, 1);

  const missingNotice = missing.length > 0 && (
    <div role="alert" className="shrink-0 rounded-[10px] border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-foreground flex items-start gap-2">
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-warning" aria-hidden />
      <div className="min-w-0">
        <p className="font-medium">{missing.length === 1 ? '1 caso marcado ficou' : `${missing.length} casos marcados ficaram`} fora da execução</p>
        <ul className="max-h-24 overflow-y-auto">
          {missing.map((c) => (
            <li key={c.key} className="break-words">
              <span className="font-mono text-xs font-semibold">{c.key}</span> {c.error ?? 'sem evidência criada'}
            </li>
          ))}
        </ul>
        <p>Volte à etapa Casos e inicie de novo para tentar outra vez, ou desmarque o que não vai testar.</p>
      </div>
    </div>
  );

  const footer = (
    <StepFooter
      onBack={onBack}
      hint={pendingHint(pending, withoutSteps, missing.length)}
      extra={
        <>
          <button type="button" className={BTN} disabled={!neighborCaseKey(cases, current?.key, -1)} onClick={() => goTo(-1)}>
            <ArrowLeft className="w-4 h-4" /> Caso anterior
          </button>
          <button type="button" className={pending > 0 && nextKey ? BTN_PRIMARY : BTN} disabled={!nextKey} onClick={() => goTo(1)}>
            Próximo caso <ArrowRight className="w-4 h-4" />
          </button>
        </>
      }
      nextLabel="Ir para o envio"
      onNext={onNext}
      nextDisabled={cases.length === 0}
      nextSecondary={blocked}
    />
  );

  if (cases.length === 0) {
    return (
      <>
        <div className="flex-1 min-h-0 overflow-y-auto px-8 py-5 space-y-3">
          {missingNotice}
          <p className="rounded-[14px] border border-dashed border-border p-6 text-sm text-muted-foreground">
            Nenhum caso está pronto para executar. Volte à etapa Casos, marque os casos e inicie a execução.
          </p>
        </div>
        {footer}
      </>
    );
  }

  return (
    <>
      <div className="flex-1 min-h-0 flex flex-col px-8 py-5 gap-3">
        {missingNotice}
        {ev.error && (
          <div role="alert" className="shrink-0 flex items-start gap-2 rounded-[10px] border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            <span className="flex-1">{ev.error}</span>
            <button type="button" aria-label="Dispensar o aviso" className="cursor-pointer" onClick={ev.clearError}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="flex-1 min-h-0 flex gap-6">
          <RunCaseList cases={cases} currentKey={current?.key} onSelect={setPickedKey} />
          {current && session && session.id === current.sessionId ? (
            <RunCasePanel
              runCase={current}
              session={session}
              selectedStepId={selectedStepId}
              onSelectStep={setTouchedStepId}
              onUpdate={(stepId, patch) => void ev.updateStep(stepId, patch)}
              onPickImage={(stepId, file) => {
                setTouchedStepId(stepId);
                void ev.setStepImage(stepId, file);
              }}
              onRemoveImage={(stepId) => void removeImage(stepId)}
              onOpenBug={openBug}
              getImage={ev.getImage}
              saveImage={ev.saveImage}
            />
          ) : (
            <div className="flex-1 flex items-start gap-2 text-sm text-muted-foreground">
              {ev.loading && <Loader2 className="w-4 h-4 mt-0.5 animate-spin" />}
              {ev.loading ? 'Abrindo o caso…' : 'Não consegui abrir a evidência deste caso.'}
            </div>
          )}
        </div>
      </div>
      {footer}
      {bugStep && session && <BugModal session={session} step={bugStep} onClose={() => setBugStepId(null)} bugContext={ev.bugContext} createBug={ev.createBug} />}
    </>
  );
};
