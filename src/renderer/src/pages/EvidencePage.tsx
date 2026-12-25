import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, ChevronDown, ClipboardList, Database, FileText, Globe, ListPlus, MousePointerClick, FolderOpen, ImagePlus, NotebookPen, Play, Presentation, Save, Send, SlidersHorizontal, Square, Trash2, Video } from 'lucide-react';
import { RESULT_LABEL, guessJiraKey, zephyrKeyKind, parseHttpRequestText, summarizeEvidence, type EvidenceBlockKind, type EvidenceJiraIssue, type EvidenceKind, type EvidenceReportLayout, type EvidenceResult, type EvidenceSession } from '../../../shared/evidenceTypes';
import type { ApiSuggestion } from '../components/evidence/stepBlocksShared';
import type { EvidenceCaseStep, ZephyrCaseImport, ZephyrCycleImport } from '../../../shared/evidenceCaseSteps';
import { CaseStepsModal } from '../components/evidence/CaseStepsModal';
import type { ZephyrIssueCases as ZephyrIssueCasesResult } from '../../../shared/zephyrIssueCases';
import { PublishZephyrModal } from '../components/evidence/PublishZephyrModal';
import { ZephyrIssueCases } from '../components/evidence/ZephyrIssueCases';
import { useZephyrIssueCases } from '../hooks/evidence/useZephyrIssueCases';
import { JiraPublishModal } from '../components/evidence/JiraPublishModal';
import { BugModal } from '../components/evidence/BugModal';
import { imageFilesOf, isTextPasteTarget } from '../utils/evidenceImagePaste';
import { DevEnvironmentFill } from '../components/evidence/DevEnvironmentFill';
import type { GitProjectInfo } from '../../../shared/types';
import { PrDescriptionModal } from '../components/evidence/PrDescriptionModal';
import { ReplaySettingsModal } from '../components/evidence/ReplaySettingsModal';
import { ReportCustomizeModal } from '../components/evidence/ReportCustomizeModal';
import { SessionDetails } from '../components/evidence/SessionDetails';
import { StepCard } from '../components/evidence/StepCard';
import { AFTER_CAPTURE_OPTIONS, type AfterCaptureMode } from '../utils/evidenceAfterCapture';
import { QualityPageShell } from '../components/quality/page/QualityPageShell';
import { requestConfirm } from '../components/ui/confirmService';
import { OpenTokensButton } from '../components/ui/OpenTokensButton';
import { useEvidence } from '../hooks/evidence/useEvidence';
import { useSpike } from '../hooks/evidence/useSpike';
import { saveSettingsOrWarn } from '../utils/saveSettingsOrWarn';
import { SpikeHome } from '../components/evidence/spike/SpikeHome';
import { SpikeWorkspace } from '../components/evidence/spike/SpikeWorkspace';
import { VideoRecordingControls } from '../components/evidence/VideoRecordingControls';

interface EvidencePageProps {
  isActive?: boolean;
  /** Abre Configurações › Integrações & Tokens. */
  onOpenTokenSettings?: () => void;
}

const BTN =
  'h-10 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const BTN_SM =
  'h-8 px-2.5 border border-border rounded-[10px] bg-card hover:bg-muted text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const INPUT = 'h-10 px-3 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
const TEXTAREA = 'px-3 py-2 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full resize-y field-sizing-content min-h-14 max-h-96';
const CARD = 'border border-border rounded-[14px] bg-card p-4 shadow-xs';
const LABEL = 'text-xs font-medium text-muted-foreground';
/** Última requisição de API da sessão, para o próximo passo já vir preenchido. */
function lastApiSuggestion(session: EvidenceSession): ApiSuggestion | undefined {
  for (const step of [...session.steps].reverse()) {
    for (const block of [...(step.blocks ?? [])].reverse()) {
      if (block.kind !== 'api') continue;
      const spec = parseHttpRequestText(block.request);
      if (spec) return { ...spec, environment: block.environment };
    }
  }
  return undefined;
}

const RESULT_STYLE: Record<EvidenceResult, string> = {
  pending: 'bg-muted text-muted-foreground',
  passed: 'bg-success/15 text-success',
  failed: 'bg-danger/15 text-danger',
  blocked: 'bg-warning/15 text-warning'
};

const NewSessionForm: React.FC<{
  busy: boolean;
  lookupIssue: (key: string) => Promise<EvidenceJiraIssue>;
  fetchZephyrCase: (key: string) => Promise<ZephyrCaseImport>;
  onCreate: (input: { task: string; title: string; kind: EvidenceKind; tester: string; environment: string; objective?: string; precondition?: string }, caseSteps?: EvidenceCaseStep[]) => Promise<unknown>;
  fetchZephyrCycle: (key: string) => Promise<ZephyrCycleImport>;
  onImportCycle: (cycleKey: string, caseKeys: string[], base: { tester?: string; environment?: string }) => Promise<unknown>;
  fetchIssueCases: (issueKey: string) => Promise<ZephyrIssueCasesResult>;
  onImportIssueCases: (issueKey: string, caseKeys: string[], base: { tester?: string; environment?: string }) => Promise<unknown>;
  listProjects: () => Promise<GitProjectInfo[]>;
  devEnvironment: (projectPath?: string) => Promise<{ text: string }>;
  onOpenTokenSettings?: () => void;
}> = ({ busy, lookupIssue, fetchZephyrCase, onCreate, fetchZephyrCycle, onImportCycle, fetchIssueCases, onImportIssueCases, listProjects, devEnvironment, onOpenTokenSettings }) => {
  const [task, setTask] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<EvidenceKind>('qa');
  const [tester, setTester] = useState('');
  const [environment, setEnvironment] = useState('');
  const [jiraInfo, setJiraInfo] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [looking, setLooking] = useState(false);
  // Passos do caso do Zephyr buscado no campo Tarefa (DDWMISSI-T123): criados junto com a evidência.
  const [caseSteps, setCaseSteps] = useState<EvidenceCaseStep[] | null>(null);
  const [objective, setObjective] = useState('');
  const [precondition, setPrecondition] = useState('');
  // Ciclo do Zephyr buscado no campo Tarefa (DDWMISSI-C123): uma evidência por caso marcado.
  const [cycle, setCycle] = useState<ZephyrCycleImport | null>(null);
  const [cycleSelected, setCycleSelected] = useState<string[]>([]);
  // Casos do Zephyr vinculados à issue do Jira digitada: o QA marca quais executar, um por evidência.
  const issueCases = useZephyrIssueCases(fetchIssueCases);
  const zephyrKind = zephyrKeyKind(task);
  // Chave do Zephyr ainda não buscada: criar agora faria uma evidência sem os passos. Se o caso falhou na busca, dá para seguir sem eles.
  const zephyrPending = zephyrKind === 'cycle' ? !cycle : !!zephyrKind && !jiraInfo;

  const errorText = (err: unknown) => (err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err));

  const fetchCycle = async (key: string) => {
    setLooking(true);
    try {
      const res = await fetchZephyrCycle(key);
      setTask(res.key);
      setCycle(res);
      setCycleSelected(res.caseKeys);
      setJiraInfo({ kind: 'info', text: `${res.key}: ${res.name} · ${res.caseKeys.length} ${res.caseKeys.length === 1 ? 'caso' : 'casos'}. Cada caso marcado vira uma evidência com os passos, o objetivo e a pré-condição do Zephyr.` });
    } catch (err) {
      setJiraInfo({ kind: 'error', text: errorText(err) });
    } finally {
      setLooking(false);
    }
  };

  const fetchZephyr = async () => {
    const key = task.trim().toUpperCase();
    if (looking) return;
    if (zephyrKind === 'cycle') return fetchCycle(key);
    setLooking(true);
    try {
      const res = await fetchZephyrCase(key);
      setTask(res.key);
      if (!title.trim()) setTitle(res.name);
      setCaseSteps(res.steps);
      if (res.objective && !objective.trim()) setObjective(res.objective);
      if (res.precondition && !precondition.trim()) setPrecondition(res.precondition);
      setJiraInfo({ kind: 'info', text: `${res.key}: ${res.name} · ${res.steps.length} ${res.steps.length === 1 ? 'passo será importado' : 'passos serão importados'} do Zephyr.` });
    } catch (err) {
      setJiraInfo({ kind: 'error', text: errorText(err) });
    } finally {
      setLooking(false);
    }
  };

  const fetchIssue = async () => {
    if (zephyrKind) return fetchZephyr();
    const key = guessJiraKey(task);
    if (!key || looking) return;
    setLooking(true);
    let res: EvidenceJiraIssue;
    try {
      res = await lookupIssue(key);
    } catch (err) {
      return setJiraInfo({ kind: 'error', text: errorText(err) });
    } finally {
      setLooking(false);
    }
    if (!res.success) return setJiraInfo({ kind: 'error', text: res.error ?? 'Falha ao consultar o Jira.' });
    setTask(res.issueKey ?? key);
    if (res.summary && !title.trim()) setTitle(res.summary);
    if (res.assignee && !tester.trim()) setTester(res.assignee);
    setJiraInfo({ kind: 'info', text: `${res.issueKey}: ${res.summary ?? ''}${res.status ? ` · ${res.status}` : ''}` });
    void issueCases.load(res.issueKey ?? key);
  };

  const reset = () => {
    setTask('');
    setTitle('');
    setKind('qa');
    setTester('');
    setEnvironment('');
    setJiraInfo(null);
    setCaseSteps(null);
    setObjective('');
    setPrecondition('');
    setCycle(null);
    setCycleSelected([]);
    issueCases.clear();
  };

  const submit = async () => {
    const ok = cycle
      ? await onImportCycle(cycle.key, cycleSelected, { tester, environment })
      : await onCreate({ task, title, kind, tester, environment, objective, precondition }, caseSteps ?? undefined);
    // Só limpa quando a evidência foi criada: se falhar, o que foi digitado continua para tentar de novo.
    if (ok) reset();
  };

  const submitIssueCases = async () => {
    if (issueCases.found && (await onImportIssueCases(issueCases.found.issueKey, issueCases.selected, { tester, environment }))) reset();
  };

  return (
    <div className={`${CARD} space-y-3`}>
      <h2 className="text-base font-semibold text-foreground">Nova evidência</h2>
      <div className="space-y-1.5">
        <label className={LABEL}>Tarefa (Jira ou caso do Zephyr, opcional)</label>
        <div className="flex gap-2">
        <input
          className={INPUT}
          placeholder="Ex.: DDWMISSI-6147 (Jira), DDWMISSI-T923 (caso) ou DDWMISSI-C448 (ciclo, um por caso)"
          value={task}
          onChange={(e) => {
            setTask(e.target.value);
            setJiraInfo(null);
            setCaseSteps(null);
            setCycle(null);
            setCycleSelected([]);
            issueCases.clear();
          }}
          onBlur={() => void fetchIssue()}
          onKeyDown={(e) => e.key === 'Enter' && void fetchIssue()}
        />
        <button type="button" className={BTN} disabled={looking || !(zephyrKind || guessJiraKey(task))} onClick={() => void fetchIssue()}>
          {looking ? 'Buscando…' : 'Buscar'}
        </button>
        </div>
        {jiraInfo && <p className={`text-xs ${jiraInfo.kind === 'error' ? 'text-danger' : 'text-muted-foreground'}`}>{jiraInfo.text}</p>}
        {jiraInfo?.kind === 'error' && <OpenTokensButton message={jiraInfo.text} onOpen={onOpenTokenSettings} />}
        {issueCases.note && <p className="text-xs text-muted-foreground">{issueCases.note}</p>}
        {issueCases.found && !cycle && (
          <ZephyrIssueCases found={issueCases.found} selected={issueCases.selected} busy={busy} onChange={issueCases.setSelected} onCreate={() => void submitIssueCases()} />
        )}
        {cycle && (
          <div className="max-h-48 overflow-y-auto rounded-[10px] border border-border bg-muted/20 p-2 space-y-1">
            <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <input type="checkbox" checked={cycleSelected.length === cycle.caseKeys.length} onChange={(e) => setCycleSelected(e.target.checked ? cycle.caseKeys : [])} />
              Todos os casos ({cycleSelected.length}/{cycle.caseKeys.length})
            </label>
            {cycle.caseKeys.map((k) => (
              <label key={k} className="flex items-center gap-2 text-xs font-mono text-foreground">
                <input
                  type="checkbox"
                  checked={cycleSelected.includes(k)}
                  onChange={(e) => setCycleSelected((prev) => (e.target.checked ? cycle.caseKeys.filter((c) => c === k || prev.includes(c)) : prev.filter((c) => c !== k)))}
                />
                {k}
              </label>
            ))}
          </div>
        )}
      </div>
      {!cycle && (
      <div className="space-y-1.5">
        <label className={LABEL}>Título</label>
        <input className={INPUT} placeholder="Preenchido pelo Jira, se houver tarefa; senão, um nome para a evidência" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <label className={LABEL}>Tipo</label>
          <select className={INPUT} value={kind} onChange={(e) => setKind(e.target.value as EvidenceKind)}>
            <option value="qa">Teste (QA)</option>
            <option value="dev">Desenvolvimento</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className={LABEL}>Responsável</label>
          <input className={INPUT} placeholder="Nome" value={tester} onChange={(e) => setTester(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className={LABEL}>Ambiente</label>
        <textarea className={TEXTAREA} rows={kind === 'dev' ? 4 : 2} placeholder="Versão / branch / banco" value={environment} onChange={(e) => setEnvironment(e.target.value)} />
        {kind === 'dev' && <DevEnvironmentFill listProjects={listProjects} devEnvironment={devEnvironment} onFill={setEnvironment} />}
      </div>
      {/* Do ciclo, cada evidência leva título, objetivo e pré-condição do próprio caso. */}
      {!cycle && (
        <>
      <div className="space-y-1.5">
        <label className={LABEL}>Objetivo (opcional)</label>
        <textarea className={TEXTAREA} rows={2} placeholder="Preenchido pelo caso do Zephyr, se houver" value={objective} onChange={(e) => setObjective(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <label className={LABEL}>Pré-condição (opcional)</label>
        <textarea className={TEXTAREA} rows={2} placeholder="Preenchida pelo caso do Zephyr, se houver" value={precondition} onChange={(e) => setPrecondition(e.target.value)} />
      </div>
        </>
      )}
      <button type="button" className={`${BTN_PRIMARY} w-full`} disabled={busy || looking || zephyrPending || (cycle !== null && cycleSelected.length === 0)} title={zephyrPending && !looking ? 'Use "Buscar" para trazer os passos do Zephyr antes' : undefined} onClick={() => void submit()}>
        {looking ? 'Buscando…' : cycle ? `Criar ${cycleSelected.length} ${cycleSelected.length === 1 ? 'evidência' : 'evidências'} do ciclo` : 'Iniciar evidência'}
      </button>
    </div>
  );
};

const MENU_ITEM = 'w-full px-3 py-2 text-left text-sm text-foreground hover:bg-muted flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/** Todas as saídas do relatório num só botão: abre ao clicar ou ao passar o mouse, sem esconder nada atrás de um "Outros". */
const ReportMenu: React.FC<{ busy: boolean; onReport: (withPdf: boolean, layout: EvidenceReportLayout) => void; onOpenFolder: () => void }> = ({ busy, onReport, onOpenFolder }) => {
  const [open, setOpen] = useState(false);
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" className={BTN} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <FileText className="w-3.5 h-3.5" /> Gerar relatório <ChevronDown className="w-3.5 h-3.5" />
      </button>
      {open && (
        // pt-1 em vez de margem: sem vão entre o botão e o menu, o hover não se perde no caminho.
        <div className="absolute left-0 bottom-full pb-1 z-20 min-w-[240px]">
          <div role="menu" className="rounded-[10px] border border-border bg-card shadow-lg py-1 overflow-hidden">
            <div className="px-3 pt-1 pb-0.5 text-2xs font-semibold uppercase text-muted-foreground">Relatório</div>
            <button type="button" role="menuitem" className={MENU_ITEM} disabled={busy} onClick={pick(() => onReport(false, 'document'))}>
              <FileText className="w-3.5 h-3.5" /> Abrir HTML
            </button>
            <button type="button" role="menuitem" className={MENU_ITEM} disabled={busy} onClick={pick(() => onReport(true, 'document'))}>
              <FileText className="w-3.5 h-3.5" /> Gerar PDF
            </button>
            <div className="px-3 pt-2 pb-0.5 text-2xs font-semibold uppercase text-muted-foreground border-t border-border mt-1">Slides (uma página por passo)</div>
            <button type="button" role="menuitem" className={MENU_ITEM} disabled={busy} onClick={pick(() => onReport(false, 'slides'))}>
              <Presentation className="w-3.5 h-3.5" /> Abrir HTML
            </button>
            <button type="button" role="menuitem" className={MENU_ITEM} disabled={busy} onClick={pick(() => onReport(true, 'slides'))}>
              <Presentation className="w-3.5 h-3.5" /> Gerar PDF
            </button>
            <button type="button" role="menuitem" className={`${MENU_ITEM} border-t border-border mt-1`} onClick={pick(onOpenFolder)}>
              <FolderOpen className="w-3.5 h-3.5" /> Abrir pasta da evidência
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const EvidencePage: React.FC<EvidencePageProps> = ({ isActive = true, onOpenTokenSettings }) => {
  const ev = useEvidence(isActive);
  const { session } = ev;
  const [replaySettingsOpen, setReplaySettingsOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishingZephyr, setPublishingZephyr] = useState(false);
  const [prDescription, setPrDescription] = useState(false);
  // Passo reprovado cujo bug está sendo aberto (modal).
  const [bugStepId, setBugStepId] = useState<string | null>(null);
  const bugStep = bugStepId ? session?.steps.find((s) => s.id === bugStepId) : undefined;
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Ctrl+V com imagem (ex.: recorte do Win+Shift+S) vira passo. Colar texto num campo continua sendo edição.
  useEffect(() => {
    if (!session) return undefined;
    const onPaste = (e: ClipboardEvent) => {
      if (isTextPasteTarget(e.target, e.clipboardData)) return;
      const files = imageFilesOf(e.clipboardData);
      if (!files.length) return;
      e.preventDefault();
      void ev.addImages(files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);
  const [customizingReport, setCustomizingReport] = useState(false);
  const [caseSteps, setCaseSteps] = useState(false);
  const [stepTitle, setStepTitle] = useState('');
  // Mesma preferência de Configurações > Qualidade: lida ao abrir a tela e gravada ao mudar aqui.
  const [afterCapture, setAfterCapture] = useState<AfterCaptureMode>('ask');

  useEffect(() => {
    if (!isActive) return;
    let alive = true;
    void window.electronAPI.getSettings().then((s) => alive && setAfterCapture(s.evidenceAfterCapture ?? 'ask'));
    return () => {
      alive = false;
    };
  }, [isActive]);

  // Prova pedida pela barra ("Prova de API"/"Prova de banco"): vai para o último passo, ou para um passo novo se ainda não há nenhum.
  const [proofRequest, setProofRequest] = useState<{ kinds: EvidenceBlockKind[]; n: number; stepId: string | null } | null>(null);
  const requestProof = async (kind: EvidenceBlockKind) => {
    if (!session) return;
    const last = session.steps[session.steps.length - 1];
    if (last) return setProofRequest({ kinds: [kind], n: Date.now(), stepId: last.id });
    await ev.addNote(stepTitle);
    setStepTitle('');
    setProofRequest({ kinds: [kind], n: Date.now(), stepId: null });
  };

  const changeAfterCapture = async (mode: AfterCaptureMode) => {
    const previous = afterCapture;
    setAfterCapture(mode);
    if (!(await saveSettingsOrWarn({ evidenceAfterCapture: mode }, 'A escolha não foi salva.'))) setAfterCapture((now) => (now === mode ? previous : now));
  };

  useEffect(() => {
    setPublishing(false);
    setPrDescription(false);
    setCustomizingReport(false);
    setCaseSteps(false);
  }, [session?.id]);

  // Aba "Spikes": o documento de Spike mora ao lado da sessão de evidência e abre a sessão para capturar as provas.
  const [area, setArea] = useState<'evidence' | 'spike'>('evidence');
  const spike = useSpike(isActive && area === 'spike');
  const openSpikeSession = (sessionId: string) => {
    setArea('evidence');
    void ev.open(sessionId);
  };

  const selectedSource = ev.sources.find((s) => s.id === ev.sourceId);
  const summary = session ? summarizeEvidence(session.steps) : null;
  // Evidência de desenvolvimento: sem aprovado/reprovado, esperado/obtido nem gravação e reexecução de cliques (coisas de teste).
  const qa = session?.kind === 'qa';
  const suggestion = session ? lastApiSuggestion(session) : undefined;

  return (
    <QualityPageShell icon={Camera} title="Evidências" description="Grave tela, tire prints e registre passos de teste ou desenvolvimento em relatório HTML/PDF.">
      {!session && !spike.view && (
        <div className="px-4 pt-3 md:px-5 flex gap-1" role="tablist" aria-label="Tipo de registro">
          {([['evidence', 'Evidências'], ['spike', 'Spikes']] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={area === id} onClick={() => setArea(id)}
              className={`h-9 px-4 rounded-[10px] text-sm font-medium cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${area === id ? 'bg-primary text-primary-foreground' : 'bg-card border border-border text-foreground hover:bg-muted'}`}>
              {label}
            </button>
          ))}
        </div>
      )}
      {area === 'spike' && (
        <div className="flex-1 min-h-0 overflow-auto px-4 py-3 md:px-5 md:py-4 flex flex-col">
          {spike.view ? <SpikeWorkspace spike={spike} onOpenSession={openSpikeSession} onOpenFolder={(id) => void window.electronAPI.evidenceOpenFolder(id)} /> : <SpikeHome spike={spike} />}
        </div>
      )}
      <div className={`flex-1 overflow-auto px-4 py-3 md:px-5 md:py-4 grid gap-4 content-start ${session ? '' : 'lg:grid-cols-[400px_1fr]'} ${area === 'spike' ? 'hidden' : ''}`}>
        {!session && (
          <>
          <NewSessionForm busy={ev.busy} lookupIssue={ev.lookupIssue} fetchZephyrCase={ev.fetchZephyrCase}
            onCreate={(input, steps) => ev.create(input, steps)}
            fetchZephyrCycle={ev.fetchZephyrCycle}
            onImportCycle={(key, cases, base) => ev.importZephyrCycle(key, cases, base)}
            fetchIssueCases={ev.fetchZephyrIssueCases}
            onImportIssueCases={(issueKey, cases, base) => ev.importZephyrIssueCases(issueKey, cases, base)}
            listProjects={ev.listGitProjects}
            devEnvironment={ev.devEnvironment}
            onOpenTokenSettings={onOpenTokenSettings}
          />
          <div className={`${CARD} self-start`}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-foreground">Histórico</h2>
              <button type="button" className={BTN} onClick={() => void ev.openFolder(true)}>
                <FolderOpen className="w-3.5 h-3.5" /> Pasta
              </button>
            </div>
            {ev.sessions.length === 0 && <p className="text-[13px] text-muted-foreground py-2">Nenhuma evidência gravada ainda.</p>}
            <ul className="space-y-1">
              {ev.sessions.map((s) => (
                <li key={s.id} className={`flex items-center gap-2 rounded-[10px] px-3 py-2 text-xs transition-colors hover:bg-muted/60`}>
                  <button type="button" className="flex-1 text-left min-w-0" onClick={() => void ev.open(s.id)}>
                    <div className="text-sm font-medium text-foreground truncate">{s.title}</div>
                    <div className="text-muted-foreground">
                      {new Date(s.createdAt).toLocaleString('pt-BR')} · {s.stepCount} passos{s.kind === 'qa' && s.failed ? ` · ${s.failed} reprovados` : ''}
                      {s.videoCount ? ` · ${s.videoCount} vídeo(s)` : ''}
                    </div>
                  </button>
                  <button
                    type="button"
                    title="Excluir evidência"
                    aria-label={`Excluir a evidência ${s.title}`}
                    className="p-1 rounded-[8px] text-muted-foreground hover:text-danger hover:bg-muted cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => void requestConfirm({ title: 'Excluir evidência?', message: `"${s.title}" e todos os arquivos dela serão apagados.${s.hasSpike ? '\n\nEsta sessão tem um documento de Spike, que será apagado junto.' : ''}`, confirmLabel: 'Excluir', tone: 'danger' }).then((ok) => (ok ? ev.remove(s.id) : undefined))}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          </>
        )}

        <div className={`space-y-4 min-w-0 ${session ? '' : `lg:col-span-2 order-first ${ev.message ? '' : 'hidden'}`}`}>
          {ev.message && (
            <div role="status" className={`sticky top-0 z-10 text-[13px] rounded-[10px] px-3 py-2.5 border bg-card ${ev.message.kind === 'error' ? 'border-danger/50 text-danger' : 'border-border text-foreground'}`}>
              {ev.message.text}
            </div>
          )}

          {session && summary && (
            <>
              <div
                className={`${CARD} space-y-4 ${dragging ? 'ring-2 ring-primary' : ''}`}
                onDragOver={(e) => {
                  if (!Array.from(e.dataTransfer.items).some((i) => i.kind === 'file' && i.type.startsWith('image/'))) return;
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={(e) => e.currentTarget === e.target && setDragging(false)}
                onDrop={(e) => {
                  setDragging(false);
                  const files = imageFilesOf(e.dataTransfer);
                  if (!files.length) return;
                  e.preventDefault();
                  void ev.addImages(files);
                }}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-foreground truncate">{session.title}</h2>
                    <p className="text-[13px] text-muted-foreground">
                      {[session.task, qa ? 'Teste' : 'Desenvolvimento'].filter(Boolean).join(' · ')} · {qa ? `${summary.passed}/${summary.total} aprovados` : `${summary.total} ${summary.total === 1 ? 'passo' : 'passos'}`}
                    </p>
                  </div>
                  {qa && <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${RESULT_STYLE[summary.verdict]}`}>{RESULT_LABEL[summary.verdict]}</span>}
                  <button type="button" className={BTN} disabled={ev.video.recording || ev.recordingClicks} title={ev.video.recording || ev.recordingClicks ? 'Pare a gravação antes de voltar' : 'Fecha esta evidência e volta para a lista'} onClick={ev.close}>
                    <ArrowLeft className="w-3.5 h-3.5" /> Voltar à lista
                  </button>
                </div>

                <SessionDetails session={session} onUpdate={(patch) => void ev.updateSession(patch)} listProjects={ev.listGitProjects} devEnvironment={ev.devEnvironment} />

                <div className="border-t border-border pt-4 space-y-3">
                  {/* Linha principal: o que capturar, como chamar o passo e o botão que importa. */}
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedSource && <img src={selectedSource.thumbnail} alt="" title="Pré-visualização do que será capturado" className="h-10 w-[71px] rounded-[8px] border border-border object-cover shrink-0" />}
                    <select aria-label="Capturar de" className={`${INPUT} !w-[300px]`} value={ev.sourceId} onChange={(e) => ev.setSourceId(e.target.value)} onFocus={() => void ev.refreshSources()}>
                      {ev.sources.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.isScreen ? '' : 'Janela: '}
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <input className={`${INPUT} flex-1 min-w-[200px] w-auto`} placeholder="Título do passo (opcional)" value={stepTitle} onChange={(e) => setStepTitle(e.target.value)} />
                    <button type="button" className={`${BTN_PRIMARY} h-10`} disabled={ev.busy} title="Atalho global: Ctrl+Shift+E (funciona com outra janela em foco)" onClick={() => void Promise.resolve(ev.capture(stepTitle)).then(() => setStepTitle(''))}>
                      <Camera className="w-4 h-4" /> Tirar print
                      <kbd className="ml-1 px-1.5 py-0.5 rounded-[6px] bg-primary-foreground/20 text-2xs font-medium">Ctrl+Shift+E</kbd>
                    </button>
                  </div>

                  {/* Linha secundária: outras formas de registrar e a preferência pós-print, bem menores que a ação principal. */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className={BTN_SM} disabled={ev.busy} title="Registra um passo só com texto e provas, sem imagem" onClick={() => void Promise.resolve(ev.addNote(stepTitle)).then(() => setStepTitle(''))}>
                      <NotebookPen className="w-3.5 h-3.5" /> Passo sem print
                    </button>
                    <button type="button" className={BTN_SM} disabled={ev.busy} title="Também dá para colar (Ctrl+V) um recorte do Win+Shift+S ou arrastar imagens para cá" onClick={() => fileInputRef.current?.click()}>
                      <ImagePlus className="w-3.5 h-3.5" /> Imagem do computador
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        e.target.value = '';
                        void ev.addImages(files);
                      }}
                    />
                    <button type="button" className={BTN_SM} disabled={ev.busy} title="Chama uma API e anexa a resposta ao último passo (ou cria um passo se ainda não houver)" onClick={() => void requestProof('api')}>
                      <Globe className="w-3.5 h-3.5" /> Prova de API
                    </button>
                    <button type="button" className={BTN_SM} disabled={ev.busy} title="Consulta o banco e anexa o resultado ao último passo (ou cria um passo se ainda não houver)" onClick={() => void requestProof('sql')}>
                      <Database className="w-3.5 h-3.5" /> Prova de banco
                    </button>
                    {qa && (
                      <button type="button" className={BTN_SM} disabled={ev.busy} title="Cola os passos de um caso de teste (Zephyr ou lista) e cria um passo para cada um, com dados de teste e resultado esperado" onClick={() => setCaseSteps(true)}>
                        <ListPlus className="w-3.5 h-3.5" /> Passos do caso
                      </button>
                    )}
                    {ev.recordingClicks ? (
                      <button type="button" className={`${BTN_SM} !bg-red-600 !text-white !border-red-600`} onClick={() => void ev.stopClickRecording()}>
                        <Square className="w-3.5 h-3.5" /> Parar cliques
                      </button>
                    ) : (
                      <button type="button" className={BTN_SM} disabled={ev.busy || ev.video.recording} title="Cada clique fora do Hub vira um passo com print e fica no roteiro" onClick={() => void ev.startClickRecording()}>
                        <MousePointerClick className="w-3.5 h-3.5" /> Gravar cliques
                      </button>
                    )}
                    <div className="ml-auto flex items-center gap-2">
                      <label className="text-xs text-muted-foreground whitespace-nowrap" htmlFor="evidence-after-capture" title="O que o Hub abre ou sugere logo depois de um print ou vídeo: prova por API, por banco, pelos dois ou só a mídia">
                        Provar também com
                      </label>
                      <select id="evidence-after-capture" className={`${INPUT} !h-8 !text-xs w-[260px]`} title={AFTER_CAPTURE_OPTIONS.find((o) => o.value === afterCapture)?.hint} value={afterCapture} onChange={(e) => void changeAfterCapture(e.target.value as AfterCaptureMode)}>
                        {AFTER_CAPTURE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <VideoRecordingControls video={ev.video} hasSource={Boolean(ev.sourceId)} busy={ev.busy} />

                  {ev.recordingClicks && <p className="text-xs text-danger font-medium">● Registrando cliques… (cliques no Hub não contam)</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-foreground mr-auto">
                  Passos <span className="text-muted-foreground font-normal">({session.steps.length})</span>
                </h2>
                {ev.busy && ev.replayProgress && !ev.replayProgress.finished && (
                  <span className="text-xs text-muted-foreground">
                    Executando passo {ev.replayProgress.done}/{ev.replayProgress.total}…
                  </span>
                )}
                {ev.replayProgress?.error && ev.replayProgress.sessionId === session.id && <span className="text-xs text-danger">{ev.replayProgress.error}</span>}
                <button
                  type="button"
                  className={BTN}
                  disabled={ev.busy || ev.recordingClicks || !session.steps.some((s) => s.actions?.length)}
                  title={
                    !session.steps.some((s) => s.actions?.length)
                      ? 'Para reexecutar, grave o roteiro: abra um passo e use "Roteiro de reexecução" ou grave cliques'
                      : 'Repete os cliques e digitações do roteiro e tira novos prints em uma nova evidência'
                  }
                  onClick={() =>
                    void requestConfirm({
                      title: 'Reexecutar o roteiro?',
                      message: 'O Hub vai minimizar e controlar o mouse e o teclado para repetir o roteiro, em uma nova evidência.\n\nNão mexa no computador durante a execução. Para interromper, use Ctrl+Shift+Q.',
                      confirmLabel: 'Reexecutar',
                      tone: 'warning'
                    }).then((ok) => (ok ? (ev.replay() ?? undefined) : undefined))
                  }
                >
                  <Play className="w-3.5 h-3.5" /> Reexecutar roteiro
                </button>
                <button type="button" className={BTN} title="Esperas, foco da janela, tentativas e ritmo da gravação e reexecução de cliques" onClick={() => setReplaySettingsOpen(true)}>
                  <SlidersHorizontal className="w-3.5 h-3.5" /> Ajustes
                </button>
                {replaySettingsOpen && <ReplaySettingsModal onClose={() => setReplaySettingsOpen(false)} />}
              </div>

              <ol className="space-y-3">
                {session.steps.map((step, i) => (
                  <StepCard
                    key={step.id}
                    step={step}
                    index={i}
                    sessionId={session.id}
                    afterCapture={afterCapture}
                    proofRequest={proofRequest && (proofRequest.stepId === step.id || (proofRequest.stepId === null && ev.freshStepId === step.id)) ? proofRequest : undefined}
                    onProofHandled={() => setProofRequest(null)}
                    fresh={ev.freshStepId === step.id}
                    suppressPrompt={ev.recordingClicks}
                    suggestion={suggestion}
                    image={{ getImage: ev.getImage, saveImage: ev.saveImage }}
                    onDismissFresh={ev.dismissFresh}
                    onUpdate={(patch) => void ev.updateStep(step.id, patch)}
                    onDelete={() => void ev.deleteStep(step.id)}
                    onDuplicate={() => void ev.duplicateStep(step.id)}
                    onOpenBug={() => setBugStepId(step.id)}
                    onAttachDevProof={(kind) => void ev.attachDevProof(step.id, kind)}
                    onMove={(direction) => void ev.moveStep(step.id, direction)}
                    qa={session.kind === 'qa'}
                    isFirst={i === 0}
                    isLast={i === session.steps.length - 1}
                    onCapture={() => void ev.captureStep(step.id)}
                    onSetImage={(file) => void ev.setStepImage(step.id, file)}
                    onRemoveScreenshot={() => void ev.removeScreenshot(step.id)}
                    onRemoveVideo={() => void ev.removeVideo(step.id)}
                    onSetActions={(next) => void ev.setActions(step.id, next)}
                    blocksApi={{
                      addBlock: (input) => ev.addBlock(step.id, input),
                      updateBlock: (blockId, patch) => ev.updateBlock(step.id, blockId, patch),
                      deleteBlock: (blockId) => ev.deleteBlock(step.id, blockId),
                      runHttp: ev.runHttp,
                      runSql: ev.runSql,
                      listConnections: ev.listConnections,
                      listEnvironments: ev.listEnvironments
                    }}
                  />
                ))}
                {session.steps.length === 0 && (
                  <li className="border border-dashed border-border rounded-[14px] p-6 text-center text-[13px] text-muted-foreground">Nenhum passo ainda: tire um print ou adicione um passo.</li>
                )}
              </ol>

              {session.videos.length > 0 && (
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5" /> {session.videos.join(', ')}
                </p>
              )}

              <div className={`${CARD} space-y-3`}>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className={BTN_PRIMARY} disabled={ev.busy} title="Passos e provas já são salvos sozinhos; isto só regenera o relatório HTML na pasta da evidência" onClick={() => void ev.save()}>
                    <Save className="w-4 h-4" /> Atualizar relatório HTML
                  </button>
                  {qa && (
                    <button type="button" className={BTN} disabled={ev.busy || session.steps.length === 0} title="Registra o resultado no ciclo do Zephyr; o QA confere antes de enviar" onClick={() => setPublishingZephyr(true)}>
                      <Send className="w-3.5 h-3.5" /> Publicar no Zephyr…
                    </button>
                  )}
                  <button type="button" className={BTN} disabled={ev.busy || session.steps.length === 0} title="Abre uma conferência do comentário e dos anexos; nada é enviado antes de confirmar" onClick={() => setPublishing(true)}>
                    <Send className="w-3.5 h-3.5" /> Publicar no Jira…
                  </button>
                  <button type="button" className={BTN} disabled={ev.busy} title="Resumo em Markdown (até 4000 caracteres) para colar na descrição do pull request" onClick={() => setPrDescription(true)}>
                    <ClipboardList className="w-3.5 h-3.5" /> Descrição do PR
                  </button>
                  <button
                    type="button"
                    className={BTN}
                    disabled={ev.busy}
                    title="Escolher seções, passos, prints e provas, reordenar passos e editar textos antes de gerar o relatório"
                    onClick={() => setCustomizingReport(true)}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" /> Personalizar relatório…
                  </button>
                  <ReportMenu busy={ev.busy} onReport={(pdf, layout) => void ev.report(pdf, layout)} onOpenFolder={() => void ev.openFolder()} />
                  <span className="text-xs text-muted-foreground">Passos e provas já são gravados a cada alteração.</span>
                </div>
              </div>

              {publishingZephyr && (
                <PublishZephyrModal
                  session={session}
                  busy={ev.busy}
                  onClose={() => setPublishingZephyr(false)}
                  onPublish={ev.publishZephyr}
                  onResendPrints={ev.resendZephyrPrints}
                />
              )}

              {caseSteps && <CaseStepsModal busy={ev.busy} onClose={() => setCaseSteps(false)} onCreate={async (steps, fromCase) => {
                    if (!(await ev.addCaseSteps(steps))) return false;
                    // Objetivo e pré-condição do caso só preenchem o que ainda está vazio: não sobrescreve o que o QA escreveu.
                    const patch = {
                      ...(fromCase?.objective && !session.objective?.trim() ? { objective: fromCase.objective } : {}),
                      ...(fromCase?.precondition && !session.precondition?.trim() ? { precondition: fromCase.precondition } : {})
                    };
                    if (Object.keys(patch).length) await ev.updateSession(patch);
                    return true;
                  }} onFetchZephyr={(key) => ev.fetchZephyrCase(key)} />}

              {prDescription && <PrDescriptionModal session={session} onClose={() => setPrDescription(false)} />}
              {bugStep && <BugModal session={session} step={bugStep} onClose={() => setBugStepId(null)} bugContext={ev.bugContext} createBug={ev.createBug} />}

              {customizingReport && (
                <ReportCustomizeModal
                  session={session}
                  busy={ev.busy}
                  onClose={() => setCustomizingReport(false)}
                  onGenerate={async (withPdf, layout, opts) => {
                    await ev.report(withPdf, layout, opts);
                  }}
                />
              )}

              {publishing && (
                <JiraPublishModal
                  session={session}
                  onClose={() => setPublishing(false)}
                  lookupIssue={ev.lookupIssue}
                  previewJira={ev.previewJira}
                  publish={async (key, withVideos, attachFiles) => {
                    const result = await ev.publish(key, withVideos, attachFiles);
                    // Evidência iniciada sem tarefa: guarda a chave usada para não pedir de novo.
                    if (result?.success && result.issueKey && !session.task.trim()) void ev.updateSession({ task: result.issueKey });
                    return result;
                  }}
                />
              )}
            </>
          )}
        </div>
      </div>
    </QualityPageShell>
  );
};

export default EvidencePage;
