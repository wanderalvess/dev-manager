import React, { useMemo, useState } from 'react';
import { FileText, Presentation, RotateCcw } from 'lucide-react';
import {
  buildDefaultReportOptions,
  selectStepsByResult,
  type EvidenceReportOptions,
  type EvidenceReportStepOverride
} from '../../../../shared/evidenceReportOptions';
import type { EvidenceReportLayout, EvidenceSession } from '../../../../shared/evidenceTypes';
import { Modal } from '../ui/Modal';
import { ReportStepRow } from './ReportStepRow';

const BTN =
  'h-9 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'h-9 px-3.5 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const INPUT =
  'h-9 px-3 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
const LABEL = 'text-xs font-medium text-muted-foreground';

export interface ReportCustomizeModalProps {
  session: EvidenceSession;
  busy: boolean;
  onClose: () => void;
  onGenerate: (withPdf: boolean, layout: EvidenceReportLayout, options: EvidenceReportOptions) => Promise<void>;
}

/** Permite escolher o que entra no relatório, reordenar passos e ajustar textos antes de gerar HTML/PDF/Slides. */
export const ReportCustomizeModal: React.FC<ReportCustomizeModalProps> = ({ session, busy, onClose, onGenerate }) => {
  const [options, setOptions] = useState<EvidenceReportOptions>(() => buildDefaultReportOptions(session));
  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({});
  const stepById = useMemo(() => new Map(session.steps.map((s) => [s.id, s])), [session.steps]);

  const steps = options.steps ?? [];
  const includedCount = steps.filter((s) => s.included !== false).length;

  const updateStep = (id: string, patch: Partial<EvidenceReportStepOverride>) => {
    setOptions((prev) => ({
      ...prev,
      steps: (prev.steps ?? []).map((s) => (s.id === id ? { ...s, ...patch } : s))
    }));
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    setOptions((prev) => {
      const list = [...(prev.steps ?? [])];
      const target = index + delta;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...prev, steps: list };
    });
  };

  const toggleBlock = (stepId: string, blockId: string, include: boolean) => {
    setOptions((prev) => ({
      ...prev,
      steps: (prev.steps ?? []).map((s) => {
        if (s.id !== stepId) return s;
        const set = new Set(s.excludedBlockIds ?? []);
        if (include) set.delete(blockId);
        else set.add(blockId);
        return { ...s, excludedBlockIds: [...set] };
      })
    }));
  };

  const toggleVideo = (name: string, include: boolean) => {
    setOptions((prev) => {
      const set = new Set(prev.includedVideos ?? session.videos);
      if (include) set.add(name);
      else set.delete(name);
      return { ...prev, includedVideos: [...set] };
    });
  };

  const setAllSteps = (included: boolean) => {
    setOptions((prev) => ({ ...prev, steps: (prev.steps ?? []).map((s) => ({ ...s, included })) }));
  };

  const runExport = async (withPdf: boolean, layout: EvidenceReportLayout) => {
    await onGenerate(withPdf, layout, options);
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      closeOnEscape={false}
      closeOnBackdrop={false}
      dismissible={!busy}
      title="Personalizar relatório de evidências"
      description="Escolha o que entra, reordene passos ou ajuste textos só para esta exportação (a sessão salva não é alterada)."
      footer={
        <div className="flex flex-wrap items-center gap-2 w-full">
          <button type="button" className={BTN} disabled={busy} onClick={() => setOptions(buildDefaultReportOptions(session))}>
            <RotateCcw className="w-3.5 h-3.5" /> Restaurar padrão
          </button>
          <div className="flex-1" />
          <button type="button" className={BTN} disabled={busy} onClick={onClose}>
            Fechar
          </button>
          <button type="button" className={BTN} disabled={busy} onClick={() => void runExport(false, 'slides')}>
            <Presentation className="w-3.5 h-3.5" /> Slides (HTML)
          </button>
          <button type="button" className={BTN} disabled={busy} onClick={() => void runExport(true, 'slides')}>
            <Presentation className="w-3.5 h-3.5" /> Slides (PDF)
          </button>
          <button type="button" className={BTN} disabled={busy} onClick={() => void runExport(false, 'document')}>
            <FileText className="w-3.5 h-3.5" /> Gerar HTML
          </button>
          <button type="button" className={BTN_PRIMARY} disabled={busy} onClick={() => void runExport(true, 'document')}>
            <FileText className="w-3.5 h-3.5" /> Gerar PDF
          </button>
        </div>
      }
    >
      <div className="space-y-4 pb-2">
        <div className="space-y-1.5">
          <label htmlFor="report-custom-title" className={LABEL}>
            Título do relatório
          </label>
          <input
            id="report-custom-title"
            className={INPUT}
            value={options.title ?? ''}
            onChange={(e) => setOptions((prev) => ({ ...prev, title: e.target.value }))}
          />
        </div>

        <div className="rounded-[10px] border border-border/70 bg-muted/20 p-3 space-y-2">
          <div className={LABEL}>Seções incluídas</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-foreground">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.includeMeta !== false}
                onChange={(e) => setOptions((prev) => ({ ...prev, includeMeta: e.target.checked }))}
              />
              Metadados (tarefa, responsável, ambiente)
            </label>
            {(session.links?.length ?? 0) > 0 && (
              <label className={`flex items-center gap-2 ${options.includeMeta === false ? 'opacity-50' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  disabled={options.includeMeta === false}
                  checked={options.includeMeta !== false && options.includeLinks !== false}
                  onChange={(e) => setOptions((prev) => ({ ...prev, includeLinks: e.target.checked }))}
                />
                Links ({session.links?.length})
              </label>
            )}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.includeSummary !== false}
                onChange={(e) => setOptions((prev) => ({ ...prev, includeSummary: e.target.checked }))}
              />
              Resumo de passos
            </label>
            {session.kind === 'qa' && <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.includeStepStatus !== false}
                onChange={(e) => setOptions((prev) => ({ ...prev, includeStepStatus: e.target.checked }))}
              />
              Status dos passos
            </label>}
            {session.videos.length > 0 && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.includeVideos !== false}
                  onChange={(e) => setOptions((prev) => ({ ...prev, includeVideos: e.target.checked }))}
                />
                Gravações ({session.videos.length})
              </label>
            )}
          </div>
          {session.videos.length > 0 && options.includeVideos !== false && (
            <div className="flex flex-wrap gap-3 pt-1 pl-1 text-xs text-muted-foreground">
              {session.videos.map((v) => {
                const checked = (options.includedVideos ?? session.videos).includes(v);
                return (
                  <label key={v} className="flex items-center gap-1.5 cursor-pointer font-mono">
                    <input type="checkbox" checked={checked} onChange={(e) => toggleVideo(v, e.target.checked)} />
                    {v}
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className={LABEL}>
              Passos no relatório ({includedCount}/{steps.length})
            </span>
            {steps.length > 0 && (
              <div className="flex items-center gap-3 text-xs">
                {session.kind === 'qa' && (
                  <>
                    <button type="button" className="text-muted-foreground hover:text-foreground cursor-pointer" onClick={() => setOptions((prev) => selectStepsByResult(prev, session, ['failed']))}>
                      Só reprovados
                    </button>
                    <button type="button" className="text-muted-foreground hover:text-foreground cursor-pointer" onClick={() => setOptions((prev) => selectStepsByResult(prev, session, ['passed']))}>
                      Só aprovados
                    </button>
                    <button type="button" className="text-muted-foreground hover:text-foreground cursor-pointer" onClick={() => setOptions((prev) => selectStepsByResult(prev, session, ['failed', 'blocked', 'pending']))}>
                      Reprovados, bloqueados e pendentes
                    </button>
                  </>
                )}
                <button type="button" className="text-muted-foreground hover:text-foreground cursor-pointer" onClick={() => setAllSteps(true)}>
                  Marcar todos
                </button>
                <button type="button" className="text-muted-foreground hover:text-foreground cursor-pointer" onClick={() => setAllSteps(false)}>
                  Desmarcar todos
                </button>
              </div>
            )}
          </div>

          {steps.length === 0 && (
            <p className="text-xs text-muted-foreground rounded-[10px] border border-dashed border-border p-4 text-center">
              Esta evidência ainda não tem passos registrados.
            </p>
          )}

          <ol className="space-y-2">
            {steps.map((ov, index) => {
              const orig = stepById.get(ov.id);
              if (!orig) return null;
              return (
                <ReportStepRow
                  key={ov.id}
                  override={ov}
                  step={orig}
                  index={index}
                  total={steps.length}
                  expanded={!!expandedStepIds[ov.id]}
                  onToggleExpand={() => setExpandedStepIds((prev) => ({ ...prev, [ov.id]: !prev[ov.id] }))}
                  onUpdate={(patch) => updateStep(ov.id, patch)}
                  onMove={(delta) => moveStep(index, delta)}
                  onToggleBlock={(blockId, include) => toggleBlock(ov.id, blockId, include)}
                  qa={session.kind === 'qa'}
                />
              );
            })}
          </ol>
        </div>
      </div>
    </Modal>
  );
};
