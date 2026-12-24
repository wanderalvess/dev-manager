import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle, Copy, Check, Table } from 'lucide-react';
import type { QaExecutionResult } from '../../../../../shared/types';
import { qaResultOutcome } from '../../../../../shared/qaRegressionOutcome';

const BADGE = {
  passed: { icon: CheckCircle2, label: 'Aprovado', className: 'bg-success/10 text-success' },
  failed: { icon: XCircle, label: 'Reprovado', className: 'bg-danger/10 text-danger' },
  unverified: { icon: AlertTriangle, label: 'Verificação incompleta', className: 'bg-warning/10 text-warning' }
};

const BUTTON =
  'h-8 px-2.5 rounded-lg bg-card hover:bg-muted text-foreground border border-border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer';

interface QaRunnerResultHeaderProps {
  result: QaExecutionResult;
  /** As entradas mudaram depois desta execução. */
  outdated: boolean;
  issueKey: string;
  onChangeIssueKey: (value: string) => void;
  copiedKey: string | null;
  onCopyMarkdown: () => void;
  onCopyJira: () => void;
}

export const QaRunnerResultHeader: React.FC<QaRunnerResultHeaderProps> = ({
  result,
  outdated,
  issueKey,
  onChangeIssueKey,
  copiedKey,
  onCopyMarkdown,
  onCopyJira
}) => {
  const badge = BADGE[qaResultOutcome(result)];
  const BadgeIcon = badge.icon;
  return (
    <div className="px-4 py-2.5 border-b border-border space-y-2 shrink-0">
      {outdated && (
        <p role="status" className="flex items-center gap-1.5 text-xs text-warning">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          O template, o banco, o payload ou as variáveis mudaram depois desta execução. Execute de novo para conferir os atuais.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground tabular-nums">
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${badge.className}`}>
              <BadgeIcon className="w-3.5 h-3.5" />
              {badge.label}
            </span>
            <span>
              <b className="text-foreground">{result.totalAssertions}</b> verificações
            </span>
            <span className="text-success">{result.passedAssertions} aprovadas</span>
            <span className={result.failedAssertions > 0 ? 'text-danger' : ''}>{result.failedAssertions} reprovadas</span>
            {result.warningAssertions > 0 && <span className="text-warning">{result.warningAssertions} em alerta</span>}
          </div>
          <p className="text-xs text-muted-foreground">
            {result.templateName}
            {result.connectionName ? ` · ${result.connectionName}` : ''} · {new Date(result.timestamp).toLocaleString('pt-BR')} · {result.durationMs} ms
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label className="flex items-center h-8 bg-background border border-border rounded-lg px-2 text-xs">
            <span className="text-muted-foreground mr-1.5">Issue</span>
            <input
              type="text"
              value={issueKey}
              onChange={(e) => onChangeIssueKey(e.target.value)}
              placeholder="PROJ-123"
              className="bg-transparent border-none text-foreground font-semibold text-xs focus:outline-hidden w-24"
              title="Entra no título da evidência copiada"
            />
          </label>

          <button type="button" onClick={onCopyMarkdown} className={BUTTON} title="Relatório completo, com as consultas">
            {copiedKey === 'markdown-report' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
            Copiar Markdown
          </button>

          <button type="button" onClick={onCopyJira} className={BUTTON}>
            {copiedKey === 'jira-markup' ? <Check className="w-3.5 h-3.5 text-success" /> : <Table className="w-3.5 h-3.5 text-muted-foreground" />}
            Copiar tabela para o Jira
          </button>
        </div>
      </div>
    </div>
  );
};
