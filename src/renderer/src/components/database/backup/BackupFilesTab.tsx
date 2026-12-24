import React from 'react';
import { FileArchive, FolderOpen, RotateCw, RotateCcw, FlaskConical } from 'lucide-react';
import { EmptyState, LoadState, UI_BUTTON_CLASS } from '../../ui/LoadState';
import type { BackupFileInfo, BackupResult, DatabaseConnectionConfig } from '../../../../../shared/types';
import { formatBytes } from '../../../utils/backupModalUtils';
import { BackupResultBox } from './BackupResultBox';

interface BackupFilesTabProps {
  connections: DatabaseConnectionConfig[];
  backupFolder: string;
  backupFiles: BackupFileInfo[];
  isLoadingBackupFiles: boolean;
  loadError: string | null;
  onSelectFolder: () => void;
  scratchConnectionId: string;
  onScratchConnectionChange: (id: string) => void;
  restoreResult: BackupResult | null;
  drillResult: BackupResult | null;
  restoringFilePath: string | null;
  drillingFilePath: string | null;
  onRefresh: () => void;
  onRestore: (file: BackupFileInfo) => void;
  onRestoreDrill: (file: BackupFileInfo) => void;
}

export const BackupFilesTab: React.FC<BackupFilesTabProps> = ({
  connections,
  backupFolder,
  backupFiles,
  isLoadingBackupFiles,
  loadError,
  onSelectFolder,
  scratchConnectionId,
  onScratchConnectionChange,
  restoreResult,
  drillResult,
  restoringFilePath,
  drillingFilePath,
  onRefresh,
  onRestore,
  onRestoreDrill
}) => (
  <div className="space-y-4 animate-fade-in">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-muted/40 border border-border/70 rounded-xl">
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono text-muted-foreground truncate max-w-xl" title={backupFolder}>
          {backupFolder || 'Nenhuma pasta escolhida'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <select
          value={scratchConnectionId}
          onChange={(e) => onScratchConnectionChange(e.target.value)}
          aria-label="Conexão de teste (será sobrescrita)"
          title={connections.length === 0 ? 'Cadastre outra conexão do mesmo tipo de banco, fora de produção, para testar a restauração.' : undefined}
          className="bg-background border border-border/80 rounded-lg p-1.5 text-xs text-foreground focus:outline-hidden focus:border-primary"
        >
          <option value="">Conexão de teste (será sobrescrita)</option>
          {connections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.type})
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={onRefresh}
          disabled={!backupFolder.trim() || isLoadingBackupFiles}
          className="p-1.5 hover:text-foreground text-muted-foreground rounded-lg hover:bg-muted transition disabled:opacity-50 cursor-pointer"
          title="Recarregar arquivos" aria-label="Recarregar arquivos"
        >
          <RotateCw className={`w-4 h-4 ${isLoadingBackupFiles ? 'animate-spin text-primary' : ''}`} />
        </button>
      </div>
    </div>

    {restoreResult && <BackupResultBox result={restoreResult} />}

    {drillResult && (
      <BackupResultBox result={drillResult}>
        {drillResult.checksumSha256 && (
          <p className="text-2xs font-mono opacity-80 mt-1 truncate" title={drillResult.checksumSha256}>
            SHA-256: {drillResult.checksumSha256}
          </p>
        )}
      </BackupResultBox>
    )}

    <LoadState
      loading={isLoadingBackupFiles}
      error={loadError}
      errorTitle="Não foi possível ler a pasta"
      onRetry={onRefresh}
      isEmpty={backupFiles.length === 0}
      empty={
        <EmptyState
          icon={FileArchive}
          title={backupFolder.trim() ? 'Nenhum backup nesta pasta' : 'Escolha a pasta dos backups'}
          description={backupFolder.trim() ? 'Aparecem aqui os arquivos .dmp, .dump, .sql e .sql.gz.' : undefined}
          action={
            <button type="button" onClick={onSelectFolder} className={UI_BUTTON_CLASS}>
              <FolderOpen className="w-3.5 h-3.5" /> Procurar pasta
            </button>
          }
        />
      }
    >
      <div className="space-y-2 min-h-64 max-h-[calc(100vh-24rem)] overflow-y-auto">
        {backupFiles.map((f) => (
          <div
            key={f.filePath}
            className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-background/70 border border-border/70 rounded-xl gap-2 hover:border-border transition shadow-2xs"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-foreground truncate" title={f.filePath}>
                  {f.fileName}
                </span>
                <span className="text-xs px-1.5 py-0.2 rounded bg-muted border border-border/60 text-muted-foreground shrink-0">
                  {f.fileName.split('.').pop()}
                </span>
              </div>
              <div className="flex items-center gap-3 text-2xs text-muted-foreground font-mono mt-1">
                <span>{formatBytes(f.sizeBytes)}</span>
                <span>·</span>
                <span>{new Date(f.createdAt).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => onRestoreDrill(f)}
                disabled={!scratchConnectionId || drillingFilePath !== null}
                title={
                  scratchConnectionId
                    ? 'Restaura este arquivo na conexão de teste; o banco ativo não muda'
                    : 'Escolha a conexão de teste no alto da lista'
                }
                className="flex items-center gap-1.5 px-3 py-1.5 bg-info/10 hover:bg-info/20 text-info rounded-lg text-xs font-bold transition disabled:opacity-50 cursor-pointer"
              >
                {drillingFilePath === f.filePath ? (
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FlaskConical className="w-3.5 h-3.5" />
                )}
                <span>Testar restauração</span>
              </button>

              <button
                type="button"
                onClick={() => onRestore(f)}
                disabled={restoringFilePath !== null}
                title="Restaurar este backup na conexão ativa (sobrescreve dados existentes)"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-warning/10 hover:bg-warning/20 text-warning rounded-lg text-xs font-bold transition disabled:opacity-50 cursor-pointer"
              >
                {restoringFilePath === f.filePath ? (
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Restaurar</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </LoadState>
  </div>
);
