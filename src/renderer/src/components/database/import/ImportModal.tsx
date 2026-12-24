import React from 'react';
import { AlertTriangle, CheckCircle2, FileCode2, FileUp, Loader2, Square } from 'lucide-react';
import type { DatabaseConnectionConfig, TableColumnInfo } from '../../../../../shared/types';
import { useImportRun } from '../../../hooks/database/useImportRun';
import { useTableImport } from '../../../hooks/database/useTableImport';
import { importScript, MAX_SCRIPT_ROWS } from '../../../utils/import/importRun';
import { MAX_IMPORT_ROWS } from '../../../utils/import/sheet';
import { showToast } from '../../ToastHost';
import { requestConfirm } from '../../ui/confirmService';
import { Modal } from '../../ui/Modal';
import { SqlErrorPanel } from '../SqlErrorPanel';
import { ProductionTag } from '../compare/CompareSetup';
import { ImportFailure } from './ImportFailure';
import { ImportFilePicker } from './ImportFilePicker';
import { ImportMapping } from './ImportMapping';
import { ImportOptions } from './ImportOptions';
import { ImportPreview } from './ImportPreview';

interface ImportModalProps {
  table: string;
  columns?: TableColumnInfo[];
  connection: DatabaseConnectionConfig;
  /** Abre o SQL numa aba, sem executar; falso quando não coube outra aba. */
  onOpenSql: (sql: string) => boolean;
  onViewData: () => void;
  onClose: () => void;
}

const lineCount = (n: number): string => (n === 1 ? '1 linha' : `${n.toLocaleString('pt-BR')} linhas`);
const SECONDARY = 'inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const PRIMARY = 'inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

const Notice: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p role="alert" className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground select-text">
    <AlertTriangle className="mt-0.5 w-3.5 h-3.5 shrink-0 text-warning" />
    <span>{children}</span>
  </p>
);

/** Importa um CSV ou Excel para a tabela: ligar as colunas, conferir e gravar tudo ou nada. */
export const ImportModal: React.FC<ImportModalProps> = ({ table, columns, connection, onOpenSql, onViewData, onClose }) => {
  const state = useTableImport(connection, table, columns);
  const run = useImportRun(connection, table);
  const { plan, data } = state;
  const { progress, outcome } = run;
  const isDone = outcome?.status === 'done';
  // Depois de um "não sei se gravou", importar de novo pode duplicar tudo
  const isUnknown = outcome?.status === 'unknown';

  const askAndRun = async () => {
    if (!plan) return;
    const confirmed = await requestConfirm({
      title: `Importar ${lineCount(plan.rows.length)} em ${table}?`,
      message:
        (connection.isProduction ? 'Esta conexão é de PRODUÇÃO.\n\n' : '') +
        `As linhas entram como registros novos em ${connection.name}, e as triggers da tabela rodam para cada uma. Se alguma for recusada, nada fica gravado.`,
      confirmLabel: 'Importar',
      tone: connection.isProduction ? 'danger' : 'warning'
    });
    if (confirmed) await run.start(plan);
  };

  const openScript = () => {
    if (!plan) return;
    if (!onOpenSql(importScript(table, plan, state.ctx))) return;
    showToast(`INSERTs abertos numa aba de ${connection.name}. Nada foi executado.`, 'success');
    onClose();
  };

  const sqlOfLine = (line: number): string => {
    const row = plan?.rows.find((r) => r.line === line);
    return plan && row ? importScript(table, { ...plan, rows: [row] }, state.ctx) : '';
  };

  const footer = progress ? (
    <div className="flex w-full items-center gap-4">
      <div className="min-w-0 flex-1">
        <div role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} aria-label="Importação" className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-[width]" style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }} />
        </div>
        <p className="mt-1 text-xs tabular-nums text-muted-foreground">
          {run.isStopping ? 'Desfazendo...' : progress.done === progress.total ? 'Terminando...' : `${progress.done.toLocaleString('pt-BR')} de ${lineCount(progress.total)}`}
          {progress.errors > 0 && ` · ${progress.errors === 1 ? '1 recusada' : `${progress.errors} recusadas`}`}
        </p>
      </div>
      <button type="button" onClick={run.stop} disabled={run.isStopping || progress.done === progress.total} className={SECONDARY}>
        <Square className="w-3 h-3" /> Parar e desfazer
      </button>
    </div>
  ) : isDone || isUnknown ? (
    <>
      <button type="button" onClick={onClose} className={SECONDARY}>Fechar</button>
      <button
        type="button"
        onClick={() => {
          onViewData();
          onClose();
        }}
        className={PRIMARY}
      >
        Ver dados de {table}
      </button>
    </>
  ) : (
    plan && (
      <>
        <button
          type="button"
          onClick={openScript}
          disabled={!state.isReady || plan.rows.length > MAX_SCRIPT_ROWS}
          title={plan.rows.length > MAX_SCRIPT_ROWS ? `Só até ${lineCount(MAX_SCRIPT_ROWS)}` : 'Abre os comandos numa aba, sem executar'}
          className={SECONDARY}
        >
          <FileCode2 className="w-3.5 h-3.5" /> Abrir INSERTs no editor
        </button>
        <button type="button" onClick={() => void askAndRun()} disabled={!state.isReady || !!connection.readOnly} className={PRIMARY}>
          <FileUp className="w-3.5 h-3.5" /> Importar {lineCount(plan.rows.length)}
        </button>
      </>
    )
  );

  return (
    <Modal
      open
      onClose={onClose}
      size="full"
      closeOnBackdrop={false}
      dismissible={!run.isRunning}
      title={`Importar para ${table}`}
      description={
        <span className="flex items-center gap-2">
          {connection.name}
          {connection.isProduction && <ProductionTag />}
        </span>
      }
      footer={footer || undefined}
    >
      <div className={`flex flex-col gap-3 pb-3 ${data && !isDone && !isUnknown ? 'h-[70vh]' : ''}`}>
        {state.loadError && <SqlErrorPanel fallbackTitle={`Não deu para ler as colunas de ${table}`} error={state.loadError} sql="" connection={connection} />}
        {connection.readOnly && <Notice>Esta conexão está marcada como somente leitura. Dá para conferir o arquivo e abrir os INSERTs no editor, mas não para importar.</Notice>}
        {state.fileError && <Notice>{state.fileError}</Notice>}

        {isDone ? (
          <p role="status" className="flex items-center gap-2 py-6 text-sm text-foreground">
            <CheckCircle2 className="w-5 h-5 text-success" />
            <span><strong>{lineCount(outcome.inserted)}</strong> {outcome.inserted === 1 ? 'gravada' : 'gravadas'} em {table}.</span>
          </p>
        ) : isUnknown ? (
          <>
            <Notice>A conexão falhou na hora de confirmar, e o banco não respondeu se gravou. Confira os dados da tabela antes de importar de novo.</Notice>
            <SqlErrorPanel fallbackTitle="A confirmação não voltou" error={outcome.error} sql="" connection={connection} />
          </>
        ) : !data ? (
          !state.loadError && <ImportFilePicker isReading={state.isReading} onChoose={state.chooseFile} />
        ) : (
          <>
            <fieldset disabled={run.isRunning} className="contents">
              <ImportOptions
                state={{
                  ...state,
                  // Arquivo novo: o resultado da tentativa anterior não vale mais
                  chooseFile: (file) => {
                    run.clearOutcome();
                    return state.chooseFile(file);
                  }
                }}
              />
            </fieldset>
            {outcome?.status === 'stopped' && (
              <Notice>
                {outcome.waiting
                  ? 'Importação parada, e nada será gravado. O banco ainda não respondeu: outra sessão deve estar segurando a tabela, e a aba Travas mostra qual.'
                  : 'Importação parada. Nada foi gravado.'}
              </Notice>
            )}
            {state.tooManyRows ? (
              <Notice>O arquivo tem mais de {lineCount(MAX_IMPORT_ROWS)}. Divida em partes ou use o SQL*Loader.</Notice>
            ) : data.rows.length === 0 ? (
              <Notice>Não há linhas para importar{state.firstRowIsHeader ? ' depois do cabeçalho' : ''}.</Notice>
            ) : outcome?.status === 'failed' ? (
              <>
                <ImportFailure outcome={outcome} connection={connection} sqlOfLine={sqlOfLine} />
                <button type="button" onClick={run.clearOutcome} className="self-start text-xs font-medium text-primary hover:underline cursor-pointer">
                  Voltar para as colunas
                </button>
              </>
            ) : (
              <div className="grid min-h-0 flex-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <fieldset disabled={run.isRunning} className="min-h-0 min-w-0 overflow-auto pr-1">
                  {state.isLoading ? (
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Lendo as colunas de {table}...
                    </p>
                  ) : (
                    <ImportMapping state={state} />
                  )}
                </fieldset>
                {plan && state.mappedCount > 0 ? (
                  <ImportPreview plan={plan} />
                ) : (
                  <p className="text-xs text-muted-foreground">Escolha ao lado em qual coluna da tabela entra cada coluna do arquivo.</p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
};
