import React from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight } from 'lucide-react';
import type { EvidenceReportStepOverride } from '../../../../shared/evidenceReportOptions';
import { BLOCK_KIND_LABEL, PHASE_LABEL, RESULT_LABEL, type EvidenceStep } from '../../../../shared/evidenceTypes';

const INPUT =
  'h-9 px-3 border border-input rounded-[10px] bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
const TEXTAREA =
  'px-3 py-1.5 border border-input rounded-[10px] bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full resize-y field-sizing-content min-h-14 max-h-96';

export interface ReportStepRowProps {
  override: EvidenceReportStepOverride;
  step: EvidenceStep;
  index: number;
  total: number;
  expanded: boolean;
  onToggleExpand: () => void;
  onUpdate: (patch: Partial<EvidenceReportStepOverride>) => void;
  onMove: (delta: -1 | 1) => void;
  onToggleBlock: (blockId: string, include: boolean) => void;
  /** Só evidência de teste tem resultado e esperado/obtido. */
  qa: boolean;
}

export const ReportStepRow: React.FC<ReportStepRowProps> = ({
  override,
  step,
  index,
  total,
  expanded,
  onToggleExpand,
  onUpdate,
  onMove,
  onToggleBlock,
  qa
}) => {
  const included = override.included !== false;
  const excludedBlocks = new Set(override.excludedBlockIds ?? []);
  const blocks = step.blocks ?? [];

  return (
    <li
      className={`rounded-[10px] border border-border bg-card p-2.5 space-y-2 transition-opacity ${included ? '' : 'opacity-55'}`}
    >
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          aria-label={`Incluir passo ${index + 1}`}
          checked={included}
          onChange={(e) => onUpdate({ included: e.target.checked })}
        />
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            title="Mover para cima"
            disabled={index === 0}
            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer"
            onClick={() => onMove(-1)}
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Mover para baixo"
            disabled={index === total - 1}
            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer"
            onClick={() => onMove(1)}
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>
        <span className="text-xs font-semibold text-muted-foreground w-5 text-center shrink-0">{index + 1}.</span>
        <input
          className={INPUT}
          disabled={!included}
          value={override.title ?? ''}
          aria-label={`Título do passo ${index + 1} no relatório`}
          onChange={(e) => onUpdate({ title: e.target.value })}
        />
        {qa && <span className="text-2xs text-muted-foreground shrink-0">{RESULT_LABEL[step.result]}</span>}
        {qa && <button
          type="button"
          disabled={!included}
          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-40"
          title="Editar textos esperado/obtido"
          onClick={onToggleExpand}
        >
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>}
      </div>

      {included && (step.screenshot || blocks.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-6 text-xs text-muted-foreground">
          {step.screenshot && (
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={override.includeScreenshot !== false}
                onChange={(e) => onUpdate({ includeScreenshot: e.target.checked })}
              />
              Print ({step.screenshot})
            </label>
          )}
          {blocks.map((b) => (
            <label key={b.id} className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!excludedBlocks.has(b.id)}
                onChange={(e) => onToggleBlock(b.id, e.target.checked)}
              />
              {PHASE_LABEL[b.phase]} · {BLOCK_KIND_LABEL[b.kind]}
              {b.title ? `: ${b.title}` : ''}
            </label>
          ))}
        </div>
      )}

      {qa && included && expanded && (
        <div className="grid gap-2 md:grid-cols-2 pl-6 pt-1">
          <textarea
            className={TEXTAREA}
            rows={2}
            placeholder="Esperado (vazio oculta no relatório)"
            value={override.expected ?? ''}
            onChange={(e) => onUpdate({ expected: e.target.value })}
          />
          <textarea
            className={TEXTAREA}
            rows={2}
            placeholder="Obtido (vazio oculta no relatório)"
            value={override.actual ?? ''}
            onChange={(e) => onUpdate({ actual: e.target.value })}
          />
        </div>
      )}
    </li>
  );
};
