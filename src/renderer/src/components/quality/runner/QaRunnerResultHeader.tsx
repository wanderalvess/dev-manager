import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle, Copy, Check, Table } from 'lucide-react';
import type { QaExecutionResult } from '../../../../../shared/types';
import { qaResultOutcome } from '../../../../../shared/qaRegressionOutcome';

const BADGE = {
  passed: { icon: CheckCircle2, label: 'CONFORME (100%)', className: 'bg-success/10 text-success border-success/30' },
  failed: { icon: XCircle, label: 'DIVERGÊNCIA DETECTADA', className: 'bg-danger/10 text-danger border-danger/30' },
  unverified: { icon: AlertTriangle, label: 'NÃO VERIFICADO POR COMPLETO', className: 'bg-warning/10 text-warning border-warning/30' }
};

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
    <div className="px-4 py-2.5 border-b border-border bg-card space-y-2 shrink-0">
      {outdated && (
        <p role="status" className="flex items-center gap-1.5 text-xs text-warning">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Resultado de uma execução anterior: o cenário, o banco, o payload ou os binds mudaram. Execute de novo para conferir os atuais.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        <b className="text-foreground">{result.templateName}</b>
        {result.connectionName ? ` · ${result.connectionName}` : ''} · {new Date(result.timestamp).toLocaleString('pt-BR')}
      </p>
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div className="flex items-center gap-3 flex-wrap">
        {/* Badge de Status Técnico */}
        <span
          className={`px-2 py-0.5 rounded text-xs font-mono font-bold uppercase inline-flex items-center gap-1.5 border ${
            badge.className
          }`}
        >
          <BadgeIcon className="w-3.5 h-3.5" />
          <span>{badge.label}</span>
        </span>

        {/* Telemetria com tabular-nums */}
        <div className="flex items-center gap-2.5 text-xs text-muted-foreground font-mono">
          <span>
            Total: <b className="text-foreground tabular-nums">{result.totalAssertions}</b>
          </span>
          <span className="text-border">|</span>
          <span className="text-success font-semibold">
            Pass: <span className="tabular-nums">{result.passedAssertions}</span>
          </span>
          <span className="text-border">|</span>
          <span className="text-danger font-semibold">
            Fail: <span className="tabular-nums">{result.failedAssertions}</span>
          </span>
          {result.warningAssertions > 0 && (
            <>
              <span className="text-border">|</span>
              <span className="text-warning font-semibold">
                Warn: <span className="tabular-nums">{result.warningAssertions}</span>
              </span>
            </>
          )}
          <span className="text-border">|</span>
          <span className="text-muted-foreground tabular-nums">{result.durationMs}ms</span>
        </div>
      </div>

      {/* Ações de Evidência para Jira */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center bg-background border border-border rounded-md px-2 py-1 text-xs">
          <span className="text-muted-foreground mr-1.5 font-mono text-2xs">Issue:</span>
          <input
            type="text"
            value={issueKey}
            onChange={(e) => onChangeIssueKey(e.target.value)}
            placeholder="PROJ-123"
            className="bg-transparent border-none text-foreground font-semibold text-xs focus:outline-hidden w-28"
            title="Chave da issue no Jira (ex: PROJ-123)"
          />
        </div>

        <button
          type="button"
          onClick={onCopyMarkdown}
          className="px-2.5 py-1 rounded-md bg-background hover:bg-muted text-foreground border border-border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Copiar relatório completo com queries e tabelas em Markdown"
        >
          {copiedKey === 'markdown-report' ? (
            <Check className="w-3.5 h-3.5 text-success" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-muted-foreground" />
          )}
          <span>Copiar Markdown</span>
        </button>

        <button
          type="button"
          onClick={onCopyJira}
          className="px-2.5 py-1 rounded-md bg-background hover:bg-muted text-foreground border border-border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Copiar tabela formatada em markup clássico do Jira"
        >
          {copiedKey === 'jira-markup' ? (
            <Check className="w-3.5 h-3.5 text-success" />
          ) : (
            <Table className="w-3.5 h-3.5 text-muted-foreground" />
          )}
          <span>Jira Table</span>
        </button>
      </div>
    </div>
    </div>
  );
};
