import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Bug, Camera, Check, ChevronDown, ChevronRight, Copy, Database, FileText, Globe, ImageIcon, ListOrdered, StickyNote, Trash2, Video, X } from 'lucide-react';
import { RESULT_LABEL, type EvidenceAction, type EvidenceBlockKind, type EvidenceMoveDirection, type EvidenceResult, type EvidenceStep } from '../../../../shared/evidenceTypes';
import { StepActions } from './StepActions';
import { StepBlocks } from './StepBlocks';
import type { ApiSuggestion, ComposeRequest, StepBlocksApi } from './stepBlocksShared';
import { StepImage, type StepImageProps } from './StepImage';
import { StepVideo } from './StepVideo';
import { imageFilesOf } from '../../utils/evidenceImagePaste';
import { PrintDropSlot } from '../issueRun/run/StepPrint';
import { requestConfirm } from '../ui/confirmService';
import type { EvidenceStepPatch } from '../../../../preload/evidenceApi';
import { autoProofKinds, type AfterCaptureMode } from '../../utils/evidenceAfterCapture';

const INPUT = 'h-10 px-3 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
const TEXTAREA = 'px-3 py-2 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full resize-y field-sizing-content min-h-14 max-h-96';
const LABEL = 'text-xs font-medium text-muted-foreground';
const STEP_BORDER: Record<EvidenceResult, string> = { pending: 'border-l-border', passed: 'border-l-success', failed: 'border-l-danger', blocked: 'border-l-warning' };
const CHIP_ON: Record<EvidenceResult, string> = { pending: 'bg-muted text-foreground', passed: 'bg-success/15 text-success', failed: 'bg-danger/15 text-danger', blocked: 'bg-warning/15 text-warning' };
const PROOF_BTN =
  'h-9 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';
/** Botão só de ícone do cabeçalho do passo: alvo de toque de 36px e anel de foco visível para teclado. */
const ICON_BTN =
  'shrink-0 p-2 rounded-[10px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30 disabled:cursor-default';

const RESULTS = Object.keys(RESULT_LABEL) as EvidenceResult[];

/** Seletor de resultado, um botão por opção: o resultado é a decisão principal do passo e não deve ficar escondida num menu. */
const ResultChips: React.FC<{ value: EvidenceResult; onChange: (r: EvidenceResult) => void }> = ({ value, onChange }) => (
  <div role="radiogroup" aria-label="Resultado do passo" className="inline-flex shrink-0 rounded-[10px] border border-border bg-card p-0.5">
    {RESULTS.map((r) => (
      <button
        key={r}
        type="button"
        role="radio"
        aria-checked={value === r}
        className={`px-2.5 h-8 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${value === r ? CHIP_ON[r] : 'text-muted-foreground hover:bg-muted'}`}
        onClick={() => value !== r && onChange(r)}
      >
        {RESULT_LABEL[r]}
      </button>
    ))}
  </div>
);

/** Aparece logo depois do print/vídeo: o passo já tem a mídia, então só falta decidir se um dado (API/SQL) também prova o resultado. */
const AfterCapturePrompt: React.FC<{ hasShot: boolean; hasVideo: boolean; hasLastApi: boolean; onPick: (kind: EvidenceBlockKind) => void; onSkip: () => void }> = ({ hasShot, hasVideo, hasLastApi, onPick, onSkip }) => (
  <div className="rounded-[10px] border border-primary/30 bg-primary/5 p-3 space-y-2.5">
    <div className="flex items-start gap-2">
      <Check className="w-4 h-4 mt-0.5 text-success shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground">{hasShot ? 'Print salvo neste passo.' : hasVideo ? 'Vídeo salvo neste passo.' : 'Passo criado.'}</p>
        <p className="text-xs text-muted-foreground">Quer provar também com um dado? A resposta da API ou o resultado do SQL entra no relatório junto do passo.</p>
      </div>
      <button type="button" title="Dispensar" className="p-1 rounded-[8px] text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer" onClick={onSkip}>
        <X className="w-4 h-4" />
      </button>
    </div>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={PROOF_BTN} onClick={() => onPick('api')}>
        <Globe className="w-4 h-4" /> Chamar uma API{hasLastApi ? ' (repete a última)' : ''}
      </button>
      <button type="button" className={PROOF_BTN} onClick={() => onPick('sql')}>
        <Database className="w-4 h-4" /> Consultar o banco
      </button>
      <button type="button" className={PROOF_BTN} onClick={() => onPick('text')}>
        <StickyNote className="w-4 h-4" /> Colar texto
      </button>
      <button type="button" className="h-9 px-3 rounded-[10px] text-sm text-muted-foreground hover:text-foreground cursor-pointer" onClick={onSkip}>
        {hasShot ? 'Só o print basta' : hasVideo ? 'Só o vídeo basta' : 'Seguir sem dados'}
      </button>
    </div>
  </div>
);

export type { AfterCaptureMode };

export interface StepCardProps {
  afterCapture: AfterCaptureMode;
  step: EvidenceStep;
  index: number;
  sessionId: string;
  /** Passo acabou de ser criado: abre expandido e oferece complementar com API/SQL. */
  fresh: boolean;
  /** Durante a gravação de cliques cada clique cria um passo; o convite só atrapalharia. */
  suppressPrompt: boolean;
  suggestion?: ApiSuggestion;
  image: Omit<StepImageProps, 'name' | 'sessionId' | 'marker' | 'onRemove'>;
  blocksApi: StepBlocksApi;
  onDismissFresh: () => void;
  onUpdate: (patch: EvidenceStepPatch) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  /** Abre o bug no Jira a partir deste passo (só QA, passo reprovado). */
  onOpenBug?: () => void;
  /** Anexa o log do Karaf ou o SQL capturado do Oracle da janela de tempo deste passo. */
  onAttachDevProof?: (kind: 'karaf-log' | 'oracle-sql') => void;
  onMove: (direction: EvidenceMoveDirection) => void;
  isFirst: boolean;
  /** Evidência de teste (QA): tem resultado do passo, esperado/obtido e roteiro de reexecução. Em desenvolvimento ficam de fora. */
  qa: boolean;
  isLast: boolean;
  onRemoveScreenshot: () => void;
  /** Print neste passo, sem criar outro: captura da origem escolhida ou imagem escolhida, colada ou arrastada. */
  onCapture: () => void;
  onSetImage: (file: Blob) => void;
  onRemoveVideo: () => void;
  onSetActions: (actions: EvidenceAction[]) => void;
  /** Pedido da barra da tela ("Prova de API", "Prova de banco"): abre o passo e o compositor na prova escolhida. */
  proofRequest?: { kinds: EvidenceBlockKind[]; n: number };
  /** Chamado ao consumir o pedido, para ele não reabrir o compositor em outro passo nem ao remontar. */
  onProofHandled?: () => void;
}

export const StepCard: React.FC<StepCardProps> = ({ afterCapture, step, index, sessionId, fresh, suppressPrompt, suggestion, image, blocksApi, onDismissFresh, onUpdate, onDelete, onDuplicate, onOpenBug, onAttachDevProof, onMove, isFirst, isLast, qa, onRemoveScreenshot, onCapture, onSetImage, onRemoveVideo, onSetActions, proofRequest, onProofHandled }) => {
  const [open, setOpen] = useState(fresh);
  /** Passo vazio sai direto; com qualquer coisa registrada, pergunta antes. */
  const askDelete = async () => {
    const hasContent = !!(blocks.length || actions.length || step.screenshot || step.video || step.testData || step.expected || step.actual || step.bugKey || step.result !== 'pending');
    if (hasContent && !(await requestConfirm({ title: `Excluir o passo ${index + 1}?`, message: `"${step.title}" sai da evidência com print, provas, roteiro e textos. Não dá para desfazer.`, confirmLabel: 'Excluir passo', tone: 'danger' }))) return;
    onDelete();
  };
  const [request, setRequest] = useState<ComposeRequest | null>(null);
  const blocks = step.blocks ?? [];
  const actions = step.actions ?? [];
  const eligible = fresh && !suppressPrompt && blocks.length === 0;
  const showPrompt = eligible && afterCapture === 'ask' && !proofRequest;

  // Mais de uma prova (API e banco): a primeira abre agora e o StepBlocks abre as seguintes conforme cada uma é anexada.
  const pick = (kind: EvidenceBlockKind, then: EvidenceBlockKind[] = []) => {
    setRequest({ kind, then, n: Date.now() });
    onDismissFresh();
  };

  useEffect(() => {
    if (fresh) setOpen(true);
  }, [fresh]);

  // Gravando cliques, cada clique cria um passo e o anterior se recolhe: senão a lista vira uma pilha de prints abertos.
  useEffect(() => {
    if (suppressPrompt && !fresh) setOpen(false);
  }, [suppressPrompt, fresh]);

  useEffect(() => {
    const [first, ...rest] = autoProofKinds(afterCapture);
    if (eligible && first && !proofRequest) pick(first, rest);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligible, afterCapture]);

  useEffect(() => {
    const [first, ...rest] = proofRequest?.kinds ?? [];
    if (!first) return;
    setOpen(true);
    pick(first, rest);
    onProofHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proofRequest?.n]);

  return (
    <li className={`border border-border rounded-[14px] bg-card shadow-xs border-l-4 ${qa ? STEP_BORDER[step.result] : 'border-l-border'} ${fresh ? 'ring-2 ring-primary/30' : ''}`}>
      <div className="flex items-center gap-2 p-3">
        <button type="button" title={open ? 'Recolher passo' : 'Expandir passo'} className="shrink-0 p-1 rounded-[8px] text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer" onClick={() => setOpen((v) => !v)}>
          {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        <span className="shrink-0 w-7 h-7 rounded-full bg-muted text-xs font-semibold text-foreground flex items-center justify-center">{index + 1}</span>
        <input
          className={INPUT}
          defaultValue={step.title}
          aria-label={`Título do passo ${index + 1}`}
          onBlur={(e) => e.target.value !== step.title && onUpdate({ title: e.target.value })}
        />
        <span className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-[8px] border border-border bg-muted/40 px-2 py-0.5 text-2xs font-medium text-muted-foreground">
          {step.screenshot ? (
            <>
              <ImageIcon className="w-3 h-3" /> Print
            </>
          ) : step.video ? (
            <>
              <Video className="w-3 h-3 text-primary" /> Vídeo
            </>
          ) : (
            <>
              <StickyNote className="w-3 h-3" /> Nota
            </>
          )}
        </span>
        {!open && (
          <span className="hidden md:flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
            {blocks.length > 0 && (
              <span className="inline-flex items-center gap-1" title="Provas de API, SQL ou texto">
                <Globe className="w-3.5 h-3.5" /> {blocks.length}
              </span>
            )}
            {actions.length > 0 && (
              <span className="inline-flex items-center gap-1" title="Ações no roteiro de reexecução">
                <ListOrdered className="w-3.5 h-3.5" /> {actions.length}
              </span>
            )}
          </span>
        )}
        {qa && <ResultChips value={step.result} onChange={(result) => onUpdate({ result })} />}
        <div role="group" aria-label={`Ordem do passo ${index + 1}`} className="inline-flex shrink-0 items-center rounded-[10px] border border-border/70 bg-muted/30 p-0.5">
          <button type="button" title="Mover para o início" aria-label={`Mover o passo ${index + 1} para o início`} disabled={isFirst} className={ICON_BTN} onClick={() => onMove('top')}>
            <ArrowUpToLine className="w-4 h-4" />
          </button>
          <button type="button" title="Subir passo" aria-label={`Subir o passo ${index + 1}`} disabled={isFirst} className={ICON_BTN} onClick={() => onMove('up')}>
            <ArrowUp className="w-4 h-4" />
          </button>
          <button type="button" title="Descer passo" aria-label={`Descer o passo ${index + 1}`} disabled={isLast} className={ICON_BTN} onClick={() => onMove('down')}>
            <ArrowDown className="w-4 h-4" />
          </button>
          <button type="button" title="Mover para o fim" aria-label={`Mover o passo ${index + 1} para o fim`} disabled={isLast} className={ICON_BTN} onClick={() => onMove('bottom')}>
            <ArrowDownToLine className="w-4 h-4" />
          </button>
        </div>
        <button type="button" title="Duplicar passo (copia print, roteiro e requisições; as respostas são limpas para rodar de novo)" aria-label={`Duplicar o passo ${index + 1}`} className={ICON_BTN} onClick={onDuplicate}>
          <Copy className="w-4 h-4" />
        </button>
        <button type="button" title="Excluir passo" aria-label={`Excluir o passo ${index + 1}`} className={`${ICON_BTN} hover:text-danger`} onClick={() => void askDelete()}>
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {open && (
        <div className="px-4 pb-4 pt-1 space-y-4">
          {step.screenshot && <StepImage {...image} name={step.screenshot} sessionId={sessionId} marker={step.marker} onRemove={onRemoveScreenshot} />}
          {!step.screenshot && (
            <div
              className="flex flex-wrap items-center gap-3"
              onPaste={(e) => {
                const [file] = imageFilesOf(e.clipboardData);
                if (!file) return;
                // Sem isto a página também trataria o Ctrl+V e criaria um passo novo
                e.preventDefault();
                e.stopPropagation();
                onSetImage(file);
              }}
            >
              <PrintDropSlot label={`passo ${index + 1}`} selected={false} onFile={onSetImage} />
              <button type="button" className={PROOF_BTN} title="Tira o print da tela ou janela escolhida em Capturar de e põe neste passo" onClick={onCapture}>
                <Camera className="w-4 h-4" /> Tirar print neste passo
              </button>
            </div>
          )}
          {step.video && <StepVideo sessionId={sessionId} name={step.video} onRemove={onRemoveVideo} />}

          {showPrompt && <AfterCapturePrompt hasShot={!!step.screenshot} hasVideo={!!step.video} hasLastApi={!!suggestion} onPick={pick} onSkip={onDismissFresh} />}

          <section className="space-y-2">
            <div className={LABEL}>Provas (API, SQL, texto)</div>
            <StepBlocks blocks={step.blocks} api={blocksApi} openRequest={request} suggestion={suggestion} />
            {onAttachDevProof && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Do momento deste passo:</span>
                <button type="button" className={PROOF_BTN} title="Trecho do log do Karaf entre o passo anterior e agora" onClick={() => onAttachDevProof('karaf-log')}>
                  <FileText className="w-4 h-4" /> Log do Karaf
                </button>
                <button type="button" className={PROOF_BTN} title="SQL que a captura do Statement Tracer viu entre o passo anterior e agora" onClick={() => onAttachDevProof('oracle-sql')}>
                  <Database className="w-4 h-4" /> SQL capturado do Oracle
                </button>
              </div>
            )}
            {!qa &&
              (step.bugKey ? (
                <p className="text-xs text-foreground flex items-center gap-1.5">
                  <Bug className="w-3.5 h-3.5 text-danger" /> Bug aberto: <span className="font-mono">{step.bugKey}</span>
                </p>
              ) : (
                onOpenBug && (
                  <button type="button" className={PROOF_BTN} onClick={onOpenBug}>
                    <Bug className="w-4 h-4 text-danger" /> Abrir bug no Jira
                  </button>
                )
              ))}
          </section>

          {qa && (
            <section className="space-y-2">
              <div className={LABEL}>Resultado do teste</div>
              <textarea className={TEXTAREA} rows={2} placeholder="Dados de teste (opcional): cliente, pedido, parâmetros usados neste passo" defaultValue={step.testData ?? ''} onBlur={(e) => e.target.value !== (step.testData ?? '') && onUpdate({ testData: e.target.value })} />
              <div className="grid gap-2 md:grid-cols-2">
                <textarea className={TEXTAREA} rows={2} placeholder="O que era esperado" defaultValue={step.expected ?? ''} onBlur={(e) => e.target.value !== (step.expected ?? '') && onUpdate({ expected: e.target.value })} />
                <textarea className={TEXTAREA} rows={2} placeholder={step.result === 'blocked' ? 'Por que o passo ficou bloqueado? (vai como comentário no Zephyr)' : 'O que aconteceu'} defaultValue={step.actual ?? ''} onBlur={(e) => e.target.value !== (step.actual ?? '') && onUpdate({ actual: e.target.value })} />
              </div>
              {step.bugKey ? (
                <p className="text-xs text-foreground flex items-center gap-1.5">
                  <Bug className="w-3.5 h-3.5 text-danger" /> Bug aberto: <span className="font-mono">{step.bugKey}</span>
                </p>
              ) : (
                step.result === 'failed' &&
                onOpenBug && (
                  <button type="button" className={PROOF_BTN} onClick={onOpenBug}>
                    <Bug className="w-4 h-4 text-danger" /> Abrir bug no Jira
                  </button>
                )
              )}
            </section>
          )}

          {/* Roteiro de reexecução vale para QA e dev: os dois gravam cliques. */}
          <details className="rounded-[10px] border border-border/70 bg-muted/20">
              <summary className="flex cursor-pointer select-none items-center gap-2 rounded-[10px] px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                <ListOrdered className="w-3.5 h-3.5" />
                Roteiro de reexecução {actions.length > 0 ? `(${actions.length} ${actions.length === 1 ? 'ação' : 'ações'})` : '(opcional)'}
              </summary>
              <div className="px-3 pb-3">
                <StepActions actions={step.actions} onChange={onSetActions} />
              </div>
            </details>
        </div>
      )}
    </li>
  );
};
