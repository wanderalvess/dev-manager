import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import type { DbCompareSide } from '../../../../../shared/databaseCompareTypes';
import type { DatabaseConnectionConfig, TableColumnInfo } from '../../../../../shared/types';
import { useTableCompare, type CompareSubject } from '../../../hooks/database/useTableCompare';
import { buildEqualizeSql } from '../../../utils/compareSql';
import type { CompareEntry } from '../../../utils/compareView';
import { literalContextFor } from '../../../utils/sqlRowScript';
import { showToast } from '../../ToastHost';
import { Modal } from '../../ui/Modal';
import { SqlErrorPanel } from '../SqlErrorPanel';
import { CompareResults } from './CompareResults';
import { CompareSetup, ProductionTag } from './CompareSetup';

interface CompareModalProps {
  subject: CompareSubject;
  source: DatabaseConnectionConfig;
  connections: DatabaseConnectionConfig[];
  /** Abre o SQL numa aba da conexão, sem executar; falso quando não coube outra aba. */
  onOpenSql: (connectionId: string, sql: string) => boolean;
  onClose: () => void;
}

/** O que cada lado fixou, já com o que ele herda do outro. */
const effectiveFixed = (side: DbCompareSide, other: DbCompareSide): Record<string, string | null> => ({ ...other.fixed, ...side.fixed });
const describe = (fixed: Record<string, string | null>): string => Object.entries(fixed).map(([c, v]) => `${c} = ${v ?? '[NULL]'}`).join(', ');

/** Compara uma tabela, ou um registro dela, entre duas conexões ou duas chaves da mesma conexão. Só lê os bancos. */
export const CompareModal: React.FC<CompareModalProps> = ({ subject, source, connections, onOpenSql, onClose }) => {
  const state = useTableCompare({ subject, source, connections });
  const { ran, target } = state;
  const [isAdjusting, setIsAdjusting] = useState(false);
  useEffect(() => setIsAdjusting(false), [ran]);

  const failure = ran && !ran.result.success ? ran.result : null;
  const showSetup = !ran?.result.success || isAdjusting;
  const failedConnection = failure?.side === 'target' ? target : source;

  const generateSql = async (entries: CompareEntry[]) => {
    if (!ran) return;
    let targetColumns: TableColumnInfo[] = [];
    if (entries.some((e) => e.kind === 'onlySource')) {
      const details = await window.electronAPI?.getDbTableDetails?.(target, subject.table).catch((err) => ({ success: false, error: String(err?.message ?? err), columns: [] }));
      if (!details?.success) {
        showToast(`Não deu para ler as colunas de ${subject.table} no destino: ${details?.error ?? 'sem resposta'}`, 'error');
        return;
      }
      targetColumns = details.columns;
    }
    const sql = buildEqualizeSql({
      table: subject.table,
      result: ran.result,
      entries,
      targetFixed: effectiveFixed(ran.request.target, ran.request.source),
      targetColumns,
      sourceName: source.name,
      targetName: target.name,
      ctx: literalContextFor(source.type)
    });
    if (!onOpenSql(target.id, sql)) return;
    showToast(`SQL aberto numa aba de ${target.name}. Nada foi executado.`, 'success');
    onClose();
  };

  return (
    <Modal open onClose={onClose} size="full" closeOnBackdrop={false} title={`Comparar ${subject.row ? 'registro de ' : ''}${subject.table}`}>
      <div className={`flex flex-col gap-3 pb-3 ${ran?.result.success ? 'h-[76vh]' : ''}`}>
        {showSetup ? (
          <CompareSetup state={state} />
        ) : (
          ran && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground">
              {[
                { conn: source, fixed: effectiveFixed(ran.request.source, ran.request.target) },
                { conn: target, fixed: effectiveFixed(ran.request.target, ran.request.source) }
              ].map(({ conn, fixed }, i) => (
                <React.Fragment key={i}>
                  {i === 1 && <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" aria-label="para" />}
                  <span className="flex min-w-0 items-center gap-1.5">
                    <strong className="truncate">{conn.name}</strong>
                    {conn.isProduction && <ProductionTag />}
                    <span className="truncate font-mono text-muted-foreground">{describe(fixed)}</span>
                  </span>
                </React.Fragment>
              ))}
              <button type="button" onClick={() => setIsAdjusting(true)} className="font-medium text-primary hover:underline cursor-pointer">
                Mudar a comparação
              </button>
            </div>
          )
        )}

        {state.loadError && <SqlErrorPanel fallbackTitle={`Não deu para ler as colunas de ${subject.table}`} error={state.loadError} sql="" connection={source} />}
        {failure?.reason === 'read-failed' ? (
          <SqlErrorPanel
            fallbackTitle={`Não deu para ler ${failure.side === 'target' ? 'o destino' : 'a origem'} (${failedConnection.name})`}
            error={failure.error ?? ''}
            sql=""
            connection={failedConnection}
          />
        ) : (
          failure && (
            <p role="alert" className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-foreground select-text">
              <AlertCircle className="mt-0.5 w-3.5 h-3.5 shrink-0 text-warning" />
              {failure.error}
            </p>
          )
        )}

        {ran?.result.success && (
          <CompareResults request={ran.request} result={ran.result} target={target} convertIsoDates={state.convertIsoDates} onGenerateSql={generateSql} />
        )}
      </div>
    </Modal>
  );
};
