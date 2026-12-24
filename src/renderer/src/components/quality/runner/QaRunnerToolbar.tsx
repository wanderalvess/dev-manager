import React from 'react';
import { AlertTriangle, Layers, Play, RefreshCw } from 'lucide-react';
import type { DatabaseConnectionConfig, QaRegressionTemplate } from '../../../../../shared/types';
import { getQaRunBlocker } from '../../../utils/qaRegressionRendererUtils';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';

const SELECT_CLASS =
  'bg-background border border-input text-foreground text-sm rounded-lg px-3 h-9 focus:outline-hidden focus:ring-2 focus:ring-ring min-w-0';

interface QaRunnerToolbarProps {
  oracleConnections: DatabaseConnectionConfig[];
  /** Ainda sem resposta das configurações (ou com erro): não afirma que falta conexão. */
  connectionsKnown: boolean;
  templates: QaRegressionTemplate[];
  selectedTemplate: QaRegressionTemplate | null;
  selectedTemplateId: string;
  selectedConnectionId: string;
  isRunning: boolean;
  onSelectConnection: (id: string) => void;
  onSelectTemplate: (id: string) => void;
  onRun: () => void;
  onNavigate?: (tab: string) => void;
  onOpenTemplatesManager?: () => void;
}

export const QaRunnerToolbar: React.FC<QaRunnerToolbarProps> = ({
  oracleConnections,
  connectionsKnown,
  templates,
  selectedTemplate,
  selectedTemplateId,
  selectedConnectionId,
  isRunning,
  onSelectConnection,
  onSelectTemplate,
  onRun,
  onNavigate,
  onOpenTemplatesManager
}) => {
  const runBlocker = getQaRunBlocker(selectedConnectionId, selectedTemplate);
  return (
    <div className="px-3 py-2.5 border-b border-border space-y-2 shrink-0">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="qa-regression-connection" className="text-xs font-semibold text-muted-foreground">
            Banco
          </label>
          {connectionsKnown && oracleConnections.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-foreground bg-warning/10 px-2.5 h-9 rounded-lg">
              <AlertTriangle className="w-3.5 h-3.5 text-warning" />
              <span>Nenhuma conexão Oracle cadastrada</span>
              {onNavigate && (
                <button type="button" onClick={() => onNavigate('database')} className="font-semibold text-primary hover:underline cursor-pointer">
                  Cadastrar
                </button>
              )}
            </div>
          ) : (
            <select
              id="qa-regression-connection"
              value={selectedConnectionId}
              onChange={(e) => onSelectConnection(e.target.value)}
              className={`${SELECT_CLASS} max-w-[18rem]`}
            >
              {oracleConnections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.host ? ` · ${c.host}` : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2 flex-1 min-w-[420px]">
          <label htmlFor="qa-regression-template" className="text-xs font-semibold text-muted-foreground">
            Template
          </label>
          <select
            id="qa-regression-template"
            value={selectedTemplateId}
            onChange={(e) => onSelectTemplate(e.target.value)}
            className={`${SELECT_CLASS} flex-1 min-w-0 max-w-2xl truncate`}
          >
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.steps.length} {t.steps.length === 1 ? 'passo' : 'passos'})
              </option>
            ))}
          </select>
          {onOpenTemplatesManager && (
            <button type="button" onClick={onOpenTemplatesManager} className={`${UI_BUTTON_CLASS} shrink-0`}>
              <Layers className="w-3.5 h-3.5" />
              Gerenciar templates
            </button>
          )}
        </div>

        <button type="button" onClick={onRun} disabled={isRunning || !!runBlocker} title={runBlocker ?? undefined} className={`${UI_PRIMARY_BUTTON_CLASS} shrink-0`}>
          {isRunning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          {isRunning ? 'Validando...' : 'Executar validação'}
        </button>
      </div>

      {selectedTemplate?.description && <p className="text-xs text-muted-foreground">{selectedTemplate.description}</p>}
    </div>
  );
};
