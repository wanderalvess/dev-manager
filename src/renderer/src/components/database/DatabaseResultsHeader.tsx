import React from 'react';
import { Table, Clock, Zap, CheckCircle2, AlertCircle, Lock, Radio } from 'lucide-react';
import type { QueryResult } from '../../../../shared/types';
import type { ResultTab } from '../../utils/dbPageTypes';
import type { ExportFormat } from '../../utils/databaseExportUtils';
import { ExportMenu } from './ExportMenu';

interface DatabaseResultsHeaderProps {
  activeTab: ResultTab;
  onChangeTab: (tab: ResultTab) => void;
  historyCount: number;
  isExecuting: boolean;
  queryResult: QueryResult | null;
  onExport: (format: ExportFormat) => void;
  /** Repete a consulta com o próximo limite de linhas; `nextLimit` null = já no máximo. */
  onLoadMore?: () => void;
  nextLimit?: number | null;
}

/** Barra de status com as abas de resultado e as estatísticas da última execução. */
export const DatabaseResultsHeader: React.FC<DatabaseResultsHeaderProps> = ({
  activeTab,
  onChangeTab,
  historyCount,
  isExecuting,
  queryResult,
  onExport,
  onLoadMore,
  nextLimit
}) => (
  <div className="px-3 py-1.5 bg-card/60 border-b border-border/70 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 whitespace-nowrap shrink-0">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <button
        onClick={() => onChangeTab('grid')}
        className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
          activeTab === 'grid'
            ? 'bg-primary/20 text-primary'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <Table className="w-3 h-3" />
        <span>Resultado</span>
      </button>
      <button
        type="button"
        onClick={() => onChangeTab('explain')}
        className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
          activeTab === 'explain'
            ? 'bg-warning/20 text-warning'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <Zap className="w-3 h-3" />
        <span>Explain Plan</span>
      </button>
      <button
        type="button"
        onClick={() => onChangeTab('tracer')}
        className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
          activeTab === 'tracer'
            ? 'bg-info/20 text-info'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <Radio className="w-3 h-3" />
        <span>Statement Tracer</span>
      </button>
      <button
        type="button"
        onClick={() => onChangeTab('locks')}
        className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
          activeTab === 'locks'
            ? 'bg-danger/15 text-danger'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <Lock className="w-3 h-3" />
        <span>Travas</span>
      </button>
      <button
        onClick={() => onChangeTab('history')}
        className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
          activeTab === 'history'
            ? 'bg-primary/20 text-primary'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <Clock className="w-3 h-3" />
        <span>Histórico ({historyCount})</span>
      </button>
    </div>

    {/* Estatísticas do Resultado */}
    {isExecuting ? (
      <div className="flex items-center space-x-2 text-xs text-primary font-medium animate-pulse">
        <span className="w-2 h-2 rounded-full bg-primary" />
        <span>Executando consulta...</span>
      </div>
    ) : queryResult && (
      <div className="flex items-center space-x-3 text-xs">
        {queryResult.success ? (
          <>
            <span className="text-success flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {queryResult.isQuery
                ? `${queryResult.rowCount} linha(s)`
                : `${queryResult.affectedRows ?? 0} linha(s) afetada(s)`}
            </span>
            <span className="text-muted-foreground font-mono">
              {queryResult.executionTimeMs} ms
            </span>
            {queryResult.isQuery && queryResult.truncated && (
              <span className="flex items-center gap-1.5">
                <span
                  className="text-warning font-semibold"
                  title="O banco tem mais linhas do que o limite configurado."
                >
                  Limite atingido: há mais linhas
                </span>
                {nextLimit && onLoadMore ? (
                  <button
                    type="button"
                    onClick={onLoadMore}
                    className="px-2 py-0.5 rounded bg-warning/15 text-warning hover:bg-warning/25 text-2xs font-bold cursor-pointer"
                    title={`Executar de novo trazendo até ${nextLimit} linhas`}
                  >
                    Carregar mais (até {nextLimit})
                  </button>
                ) : (
                  <span className="text-2xs text-muted-foreground">limite máximo: refine a consulta com WHERE</span>
                )}
              </span>
            )}
            {queryResult.isQuery && queryResult.rows && queryResult.rows.length > 0 && (
              <ExportMenu onExport={onExport} />
            )}
          </>
        ) : (
          <span className="text-danger flex items-center gap-1 font-semibold">
            <AlertCircle className="w-3.5 h-3.5" /> Erro na execução
          </span>
        )}
      </div>
    )}
  </div>
);
