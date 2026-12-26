import React from 'react';
import {
  Play,
  RotateCw,
  Zap,
  Save,
  SlidersHorizontal,
  HardDriveDownload,
  AlertCircle,
  Maximize2,
  Minimize2,
  ListVideo
} from 'lucide-react';
import type { DatabaseConnectionConfig, DatabaseType, SqlSnippet } from '../../../../../shared/types';
import { SqlSnippetsMenu } from './SqlSnippetsMenu';
import { formatConnectionTarget } from '../../../utils/emptyResultHint';

/** Botão secundário: numa janela estreita fica só o ícone, e o nome continua no título e para o leitor de tela. */
const SECONDARY =
  'flex items-center gap-1.5 px-2 py-1.5 bg-card hover:bg-muted border border-border/70 rounded-lg text-xs font-semibold text-foreground transition shadow-2xs disabled:opacity-50 cursor-pointer disabled:cursor-default';
const WIDE_LABEL = 'hidden @5xl:inline';
/** Os de nome mais óbvio pelo ícone só ganham texto quando sobra espaço para o nome da conexão. */
const EXTRA_LABEL = 'hidden @6xl:inline';
const ROW_LIMITS = [50, 100, 250, 500, 1000, 5000, 10000];

interface SqlEditorToolbarProps {
  sql: string;
  activeConnection: DatabaseConnectionConfig | null;
  isExecuting: boolean;
  onExecuteSql: (customSql?: string) => void;
  onExecuteScript: () => void;
  isExplaining: boolean;
  onExplainPlan: () => void;
  maxRows: number;
  setMaxRows: (n: number) => void;
  onOpenBindModal: () => void;
  onOpenBackups: () => void;
  onOpenCreateSnippet: (initialSql?: string) => void;
  customSnippets: SqlSnippet[];
  onSelectSnippet: (snippet: SqlSnippet) => void;
  onExecuteSnippetDirectly: (snippet: SqlSnippet, e?: React.MouseEvent) => void;
  onEditSnippet: (snippet: SqlSnippet, e?: React.MouseEvent) => void;
  onDeleteSnippet: (id: string, e?: React.MouseEvent) => void;
  getDbBadge: (type: DatabaseType) => React.ReactNode;
  isMaximizedActual: boolean;
  toggleMaximize: () => void;
  detectedVariables: readonly unknown[];
}

export const SqlEditorToolbar: React.FC<SqlEditorToolbarProps> = ({
  sql,
  activeConnection,
  isExecuting,
  onExecuteSql,
  onExecuteScript,
  isExplaining,
  onExplainPlan,
  maxRows,
  setMaxRows,
  onOpenBindModal,
  onOpenBackups,
  onOpenCreateSnippet,
  customSnippets,
  onSelectSnippet,
  onExecuteSnippetDirectly,
  onEditSnippet,
  onDeleteSnippet,
  getDbBadge,
  isMaximizedActual,
  toggleMaximize,
  detectedVariables
}) => (
  <div className="@container shrink-0 border-b border-border/70 bg-card/40">
    <div className="flex flex-wrap items-center justify-between gap-2 p-2">
      <div className="flex min-w-0 max-w-full flex-1 basis-40 items-center gap-2">
        {activeConnection ? (
          <>
            {getDbBadge(activeConnection.type)}
            <span className="truncate text-xs font-bold text-foreground" title={activeConnection.name}>
              {activeConnection.name}
            </span>
            <span
              className="hidden min-w-0 truncate font-mono text-2xs text-muted-foreground @5xl:inline"
              title={`${formatConnectionTarget(activeConnection)}. Usuário: ${activeConnection.user}`}
              data-testid="connection-target"
            >
              {formatConnectionTarget(activeConnection)}
            </span>
          </>
        ) : (
          <span className="flex items-center gap-1 text-xs text-warning">
            <AlertCircle className="w-3.5 h-3.5" /> Nenhuma conexão selecionada
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 [&>button]:whitespace-nowrap [&>div>button]:whitespace-nowrap">
        <SqlSnippetsMenu
          customSnippets={customSnippets}
          onOpenCreateSnippet={onOpenCreateSnippet}
          onSelectSnippet={onSelectSnippet}
          onExecuteSnippetDirectly={onExecuteSnippetDirectly}
          onEditSnippet={onEditSnippet}
          onDeleteSnippet={onDeleteSnippet}
        />

        <button
          type="button"
          onClick={() => onOpenCreateSnippet()}
          disabled={!sql.trim()}
          className={SECONDARY}
          title="Salvar a consulta do editor nas minhas consultas"
          aria-label="Salvar consulta"
        >
          <Save className="w-3.5 h-3.5 text-warning" />
        </button>

        <button
          type="button"
          data-tour="backup-button"
          onClick={onOpenBackups}
          disabled={!activeConnection}
          className={SECONDARY}
          title="Fazer backup do banco de dados conectado"
          aria-label="Backup"
        >
          <HardDriveDownload className="w-3.5 h-3.5 text-info" />
          <span className={EXTRA_LABEL}>Backup</span>
        </button>

        <button
          type="button"
          onClick={toggleMaximize}
          aria-pressed={isMaximizedActual}
          className={isMaximizedActual ? `${SECONDARY} bg-primary/20 text-primary` : SECONDARY}
          title={isMaximizedActual ? 'Restaurar o layout padrão do editor' : 'Maximizar o editor'}
          aria-label={isMaximizedActual ? 'Restaurar editor' : 'Maximizar editor'}
        >
          {isMaximizedActual ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>

        <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />

        <button
          type="button"
          onClick={onOpenBindModal}
          className={detectedVariables.length > 0 ? `${SECONDARY} bg-primary/10 text-primary` : SECONDARY}
          title={
            detectedVariables.length > 0
              ? `Configurar ${detectedVariables.length} variável(is) detectada(s) (:VAR, &VAR, @VAR, \${VAR})`
              : 'Abrir painel de parâmetros e variáveis da consulta'
          }
          aria-label="Parâmetros"
        >
          <SlidersHorizontal className={`w-3.5 h-3.5 ${detectedVariables.length > 0 ? 'text-primary' : 'text-muted-foreground'}`} />
          <span className={WIDE_LABEL}>Parâmetros</span>
          {detectedVariables.length > 0 && (
            <span className="rounded-full bg-primary/25 px-1.5 text-2xs font-bold text-primary">{detectedVariables.length}</span>
          )}
        </button>

        <button
          type="button"
          onClick={onExplainPlan}
          disabled={isExplaining || isExecuting || !activeConnection}
          className={SECONDARY}
          title="Explicar o plano de execução da consulta (Oracle, PostgreSQL, MySQL)"
          aria-label="Explain Plan"
        >
          <Zap className={`w-3.5 h-3.5 text-warning ${isExplaining ? 'animate-spin' : ''}`} />
          <span className={WIDE_LABEL}>{isExplaining ? 'Explicando...' : 'Explain Plan'}</span>
        </button>

        <label className="flex items-center gap-1 text-2xs text-muted-foreground" title="Máximo de linhas trazidas por consulta">
          <span className={EXTRA_LABEL}>Limite:</span>
          <select
            value={maxRows}
            onChange={(e) => setMaxRows(Number(e.target.value))}
            aria-label="Limite de linhas"
            className="rounded-lg border border-border/70 bg-card px-1.5 py-1.5 text-xs text-foreground focus:outline-hidden focus:border-primary cursor-pointer"
          >
            {ROW_LIMITS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={onExecuteScript}
          disabled={isExecuting || !activeConnection}
          className={SECONDARY}
          title="Executar todos os comandos do editor em sequência, parando no primeiro erro (F5)"
          aria-label="Script (F5)"
        >
          <ListVideo className="w-3.5 h-3.5 text-success" />
          <span className="hidden @xl:inline">Script (F5)</span>
        </button>

        <button
          type="button"
          data-tour="execute-sql-button"
          onClick={() => onExecuteSql()}
          disabled={isExecuting || !activeConnection}
          className="flex items-center gap-1.5 rounded-lg bg-success px-3 py-1.5 text-xs font-bold text-background shadow-xs transition hover:bg-success/90 disabled:opacity-50 cursor-pointer disabled:cursor-default"
          title="Executar o comando do cursor ou a seleção (Ctrl+Enter)"
        >
          {isExecuting ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          <span>{isExecuting ? 'Executando...' : 'Executar'}</span>
          {!isExecuting && <span className={`font-medium ${EXTRA_LABEL}`}>(Ctrl+Enter)</span>}
        </button>
      </div>
    </div>
  </div>
);
