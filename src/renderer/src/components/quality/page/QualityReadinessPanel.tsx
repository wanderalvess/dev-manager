import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { QualityMetrics, QualityValidationItem } from '../../../utils/qualityPageUtils';
import {
  STATUS_LABELS,
  calculateCategoryBreakdown,
  countOpenIssues,
  getCategoryLabel,
  getProgressWidth,
  getReadinessSummary,
  getReadinessVerdict,
  getStatusSelectClass,
  listOpenItems
} from '../../../utils/qualityPageView';
import { SECTION_TITLE_CLASS } from '../../ui/PageHeader';

interface QualityReadinessPanelProps {
  metrics: QualityMetrics;
  items: QualityValidationItem[];
}

const TONE_ICON = { neutral: Clock, success: CheckCircle2, warning: AlertTriangle, danger: XCircle } as const;
const CARD = 'p-4 rounded-xl bg-card border border-border shadow-xs space-y-4';

export const QualityReadinessPanel: React.FC<QualityReadinessPanelProps> = ({ metrics, items }) => {
  const verdict = getReadinessVerdict(
    metrics.readinessScore,
    countOpenIssues(metrics),
    metrics.total,
    metrics.pending < metrics.total
  );
  const VerdictIcon = TONE_ICON[verdict.tone];
  const openItems = listOpenItems(items);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
      <section className={CARD}>
        <h2 className={SECTION_TITLE_CLASS}>Liberação da versão</h2>
        <div className="flex flex-col items-center text-center gap-2">
          <div className={`w-24 h-24 rounded-full flex items-center justify-center border-4 text-2xl font-bold tabular-nums ${verdict.ringClass}`}>
            {metrics.readinessScore}%
          </div>
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <VerdictIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            {verdict.title}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {getReadinessSummary(metrics.failed, metrics.pending, metrics.total, metrics.blocked, metrics.inProgress)}
          </p>
        </div>

        {openItems.length > 0 && (
          <div className="pt-3 border-t border-border space-y-2">
            <h3 className="text-xs font-semibold text-foreground">Falta resolver ({openItems.length})</h3>
            <ul className="space-y-1.5 max-h-72 overflow-y-auto">
              {openItems.map((item) => (
                <li key={item.id} className="flex items-start gap-2 text-xs">
                  <span className={`shrink-0 px-1.5 py-0.5 rounded border text-2xs font-medium ${getStatusSelectClass(item.status)}`}>
                    {STATUS_LABELS[item.status] ?? item.status}
                  </span>
                  <span className="min-w-0 text-foreground break-words">{item.title}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className={`lg:col-span-2 ${CARD}`}>
        <div className="space-y-1.5">
          <div className="flex justify-between gap-3">
            <h2 className={SECTION_TITLE_CLASS}>Progresso dos testes</h2>
            <span className="text-xs text-foreground tabular-nums">
              {metrics.progress}% concluído ({metrics.executed} de {metrics.total})
            </span>
          </div>
          <div className="h-3 w-full bg-muted rounded-full overflow-hidden flex">
            <div style={{ width: getProgressWidth(metrics.passed, metrics.total) }} className="bg-success h-full transition-all" title="Aprovados" />
            <div style={{ width: getProgressWidth(metrics.blocked, metrics.total) }} className="bg-warning h-full transition-all" title="Bloqueados" />
            <div style={{ width: getProgressWidth(metrics.failed, metrics.total) }} className="bg-danger h-full transition-all" title="Falhas" />
          </div>
        </div>

        {/* Status por categoria, calculado a partir dos cenários da Matriz */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {calculateCategoryBreakdown(items).map(({ category, metrics: cat }) => (
            <div key={category} className="p-3 rounded-xl bg-muted/30 border border-border space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">{getCategoryLabel(category)}</span>
                <span className="text-2xs text-muted-foreground tabular-nums">
                  {cat.total === 0 ? 'sem cenários' : `${cat.passed}/${cat.total} aprovados`}
                </span>
              </div>
              {cat.total > 0 && (
                <>
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden flex">
                    <div style={{ width: getProgressWidth(cat.passed, cat.total) }} className="bg-success h-full" />
                    <div style={{ width: getProgressWidth(cat.blocked, cat.total) }} className="bg-warning h-full" />
                    <div style={{ width: getProgressWidth(cat.failed, cat.total) }} className="bg-danger h-full" />
                  </div>
                  <p className="text-2xs text-muted-foreground">
                    {cat.pending} pendente(s) · {cat.inProgress} em teste · {cat.failed} falha(s) · {cat.blocked} bloqueado(s)
                  </p>
                </>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
