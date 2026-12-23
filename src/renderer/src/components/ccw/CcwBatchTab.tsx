import React from 'react';
import { ShieldCheck, Loader2, DownloadCloud, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { BatchRoutineItemProgress, BatchRoutineDownloadResult } from '../../../../shared/types';
import { CcwBatchTargetSelector } from './CcwBatchTargetSelector';
import { CcwBatchProgress } from './CcwBatchProgress';

interface CcwBatchTabProps {
  targetType: 'favorites' | 'module' | 'custom';
  onTargetTypeChange: (v: 'favorites' | 'module' | 'custom') => void;
  moduleFolder: string;
  onModuleFolderChange: (v: string) => void;
  /** Pastas de módulo que existem no catálogo. */
  moduleOptions: string[];
  customCodes: string;
  onCustomCodesChange: (v: string) => void;
  winthorVersion: string;
  onWinthorVersionChange: (v: string) => void;
  backupExisting: boolean;
  onBackupExistingChange: (v: boolean) => void;
  isRunning: boolean;
  onStart: () => void;
  error: string | null;
  summary: BatchRoutineDownloadResult | null;
  progressList: BatchRoutineItemProgress[];
}

export const CcwBatchTab: React.FC<CcwBatchTabProps> = ({
  targetType,
  onTargetTypeChange,
  moduleFolder,
  onModuleFolderChange,
  moduleOptions,
  customCodes,
  onCustomCodesChange,
  winthorVersion,
  onWinthorVersionChange,
  backupExisting,
  onBackupExistingChange,
  isRunning,
  onStart,
  error,
  summary,
  progressList
}) => {
  const total = summary ? (summary.totalRoutines ?? summary.total ?? 0) : 0;
  // Escopo vazio (nenhuma favorita, módulo sem rotinas) não é sucesso: nada foi atualizado
  const summaryOk = !!summary?.success && total > 0;
  const nothingToRun =
    (targetType === 'custom' && !customCodes.trim()) || (targetType === 'module' && !moduleFolder);
  return (
  <div className="space-y-4">
    <div className="space-y-1">
      <span className="text-xs font-bold text-foreground block">
        Atualização em Lote de Rotinas (Batch Download)
      </span>
      <span className="text-2xs text-muted-foreground block">
        Baixe e atualize automaticamente um grupo de rotinas com criação prévia de cópias .bak.
      </span>
    </div>

    <CcwBatchTargetSelector value={targetType} onChange={onTargetTypeChange} />

    {/* Campos dinâmicos conforme alvo */}
    {targetType === 'module' && (
      <div className="space-y-1.5">
        <label className="text-xs font-bold text-foreground">Módulo Funcional de Destino</label>
        <select
          value={moduleFolder}
          onChange={(e) => onModuleFolderChange(e.target.value)}
          className="w-full bg-card border border-border rounded-xl px-3 py-1.5 text-xs text-foreground font-mono cursor-pointer shadow-2xs"
        >
          {moduleOptions.length === 0 && <option value="">Nenhuma pasta de módulo no catálogo</option>}
          {moduleOptions.map((mod) => (
            <option key={mod} value={mod}>
              {mod}
            </option>
          ))}
        </select>
      </div>
    )}

    {targetType === 'custom' && (
      <div className="space-y-1.5">
        <label className="text-xs font-bold text-foreground">Códigos ou Nomes das Rotinas</label>
        <textarea
          rows={2}
          placeholder="Digite os códigos separados por vírgula ou espaço (ex: 132, 529, 1406, PCSIS1700)..."
          value={customCodes}
          onChange={(e) => onCustomCodesChange(e.target.value)}
          className="w-full bg-card border border-border rounded-xl p-2.5 text-xs text-foreground font-mono resize-none shadow-2xs"
        />
      </div>
    )}

    {/* Configurações do Lote */}
    <div className="grid grid-cols-1 @lg:grid-cols-2 gap-3 p-3 rounded-xl bg-card border border-border/80">
      <div className="space-y-1">
        <label className="text-xs font-bold text-foreground">Versão do WinThor na CCW</label>
        <input
          type="text"
          value={winthorVersion}
          onChange={(e) => onWinthorVersionChange(e.target.value)}
          placeholder="37.00"
          className="w-full bg-background border border-border rounded-lg px-2.5 py-1 text-xs text-foreground font-mono"
        />
        <span className="text-2xs text-muted-foreground block font-mono">Padrão TOTVS: 37.00 (ou 38.00, 36.00)</span>
      </div>

      <div className="flex items-center space-x-2 pt-4">
        <input
          type="checkbox"
          id="batchBackupExisting"
          checked={backupExisting}
          onChange={(e) => onBackupExistingChange(e.target.checked)}
          className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
        />
        <label htmlFor="batchBackupExisting" className="text-xs font-medium text-foreground cursor-pointer flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-success" />
          <span>Gerar cópias .bak antes de substituir</span>
        </label>
      </div>
    </div>

    {/* Botão de Ação */}
    <button
      type="button"
      onClick={onStart}
      disabled={isRunning || nothingToRun}
      className="w-full py-2.5 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs shadow-primary/25 disabled:opacity-50"
    >
      {isRunning ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Executando Download em Lote...</span>
        </>
      ) : (
        <>
          <DownloadCloud className="w-4 h-4" />
          <span>Iniciar Atualização em Lote</span>
        </>
      )}
    </button>

    {/* Feedback de Erro do Batch (sem resumo; com resumo, a mensagem já aparece nele) */}
    {error && !summary && (
      <div className="p-3 rounded-xl bg-destructive/10 text-destructive text-xs flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error}</span>
      </div>
    )}

    {/* Resumo do Batch Concluído */}
    {summary && (
      <div
        className={`p-3.5 rounded-xl border text-xs space-y-1.5 animate-in fade-in duration-150 ${
          summaryOk
            ? 'bg-success/10 border-success/30 text-success'
            : 'bg-warning/10 border-warning/30 text-warning'
        }`}
      >
        <div className="flex items-center gap-2 font-bold">
          {summaryOk ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{summary.message}</span>
        </div>
        <div className="text-2xs font-mono text-muted-foreground pl-6">
          Total: <b className="text-foreground">{summary.totalRoutines ?? summary.total}</b> | Sucessos:{' '}
          <b className="text-success">{summary.successfulDownloads ?? summary.completed}</b> | Falhas:{' '}
          <b className={(summary.failedDownloads ?? summary.failed ?? 0) > 0 ? 'text-destructive' : 'text-foreground'}>
            {summary.failedDownloads ?? summary.failed ?? 0}
          </b>
        </div>
      </div>
    )}

    {progressList.length > 0 && <CcwBatchProgress progressList={progressList} />}
  </div>
  );
};
