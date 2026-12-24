import React from 'react';
import { CalendarClock, SlidersHorizontal, FlaskConical } from 'lucide-react';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import type { BackupFormState } from '../../../hooks/database/useBackupForm';
import { BACKUP_CRON_PRESETS, DRILL_CRON_PRESETS, backupResultToneClass } from '../../../utils/backupModalUtils';
import { BackupDestinationSection } from './BackupDestinationSection';
import { BackupFrequencyField } from './BackupFrequencyField';

interface BackupScheduleTabProps {
  activeConnection: DatabaseConnectionConfig;
  connections: DatabaseConnectionConfig[];
  form: BackupFormState;
  hasUnsavedChanges: boolean;
  isSavingSchedule: boolean;
  scheduleSaveResult: { success: boolean; message: string } | null;
  onSelectFolder: () => void;
  onSave: () => void;
}

export const BackupScheduleTab: React.FC<BackupScheduleTabProps> = ({
  activeConnection,
  connections,
  form,
  hasUnsavedChanges,
  isSavingSchedule,
  scheduleSaveResult,
  onSelectFolder,
  onSave
}) => {
  const {
    backupCron,
    setBackupCron,
    backupScheduleEnabled,
    setBackupScheduleEnabled,
    backupRetentionCount,
    setBackupRetentionCount,
    backupRetentionDays,
    setBackupRetentionDays,
    drillCron,
    setDrillCron,
    drillScheduleEnabled,
    setDrillScheduleEnabled,
    drillScratchConnectionId,
    setDrillScratchConnectionId,
    backupFolder
  } = form;
  const missingFolder = !backupFolder.trim();
  // A conexão salva pode ter sido excluída ou marcada como produção depois: ela já não serve para o teste.
  const hasDrillConnection = connections.some((c) => c.id === drillScratchConnectionId);

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <div className="space-y-4 min-w-0">
          <BackupDestinationSection activeConnection={activeConnection} form={form} onSelectFolder={onSelectFolder} />

          <div className="p-4 bg-background/70 border border-border/70 rounded-xl space-y-3">
            <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-primary" /> Backup automático
            </span>

            <BackupFrequencyField
              value={backupCron}
              onChange={setBackupCron}
              presets={BACKUP_CRON_PRESETS}
              emptyLabel="Sem agendamento (só manual)"
              ariaLabel="Frequência do backup automático"
            />

            <label className="flex items-center gap-2 cursor-pointer text-muted-foreground select-none">
              <input
                type="checkbox"
                checked={backupScheduleEnabled}
                onChange={(e) => setBackupScheduleEnabled(e.target.checked)}
                disabled={!backupCron.trim()}
                className="text-primary focus:ring-0 rounded"
              />
              <span className="font-semibold text-foreground text-xs">Agendamento ligado</span>
            </label>
          </div>
        </div>

        <div className="space-y-4 min-w-0">
          <div className="p-4 bg-background/70 border border-border/70 rounded-xl space-y-3">
            <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-primary" /> Backups antigos
            </span>
            <p className="text-2xs text-muted-foreground">
              Depois de cada backup, os arquivos desta conexão que passarem do limite são apagados da pasta. Os de outras conexões e os demais arquivos não são tocados.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="backup-retention-count" className="text-xs font-semibold text-foreground">Manter quantidade máxima</label>
                <div className="flex items-center gap-2">
                  <input
                    id="backup-retention-count"
                    type="number"
                    min={1}
                    value={backupRetentionCount}
                    onChange={(e) => setBackupRetentionCount(e.target.value)}
                    placeholder="Ilimitado"
                    className="w-full bg-background border border-input rounded-[10px] px-3 py-2.5 text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring font-mono text-sm"
                  />
                  <span className="text-muted-foreground shrink-0 text-xs">arquivos</span>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="backup-retention-days" className="text-xs font-semibold text-foreground">Idade máxima dos arquivos</label>
                <div className="flex items-center gap-2">
                  <input
                    id="backup-retention-days"
                    type="number"
                    min={1}
                    value={backupRetentionDays}
                    onChange={(e) => setBackupRetentionDays(e.target.value)}
                    placeholder="Sem limite"
                    className="w-full bg-background border border-input rounded-[10px] px-3 py-2.5 text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring font-mono text-sm"
                  />
                  <span className="text-muted-foreground shrink-0 text-xs">dias</span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 bg-background/70 border border-border/70 rounded-xl space-y-3">
            <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4 text-info" /> Teste de restauração automático
            </span>
            <p className="text-2xs text-muted-foreground">Restaura o backup mais recente em outra conexão, para confirmar que ele funciona.</p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <BackupFrequencyField
                value={drillCron}
                onChange={setDrillCron}
                presets={DRILL_CRON_PRESETS}
                emptyLabel="Sem teste agendado"
                ariaLabel="Frequência do teste de restauração"
              />
              <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground shrink-0 select-none">
                <input
                  type="checkbox"
                  checked={drillScheduleEnabled}
                  onChange={(e) => setDrillScheduleEnabled(e.target.checked)}
                  disabled={!drillCron.trim()}
                  className="text-primary focus:ring-0 rounded"
                />
                <span className="text-xs font-semibold text-foreground">Ligado</span>
              </label>
            </div>

            <div className="space-y-1">
              <label htmlFor="backup-drill-connection" className="text-xs font-semibold text-foreground">Conexão de teste (será sobrescrita)</label>
              <select
                id="backup-drill-connection"
                value={drillScratchConnectionId}
                onChange={(e) => setDrillScratchConnectionId(e.target.value)}
                className="w-full bg-background border border-input rounded-[10px] px-3 py-2.5 text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring text-sm"
              >
                <option value="">Escolha a conexão</option>
                {connections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type})
                  </option>
                ))}
              </select>
            </div>
            {connections.length === 0 ? (
              <p className="text-2xs text-muted-foreground">
                Nenhuma outra conexão do mesmo tipo de banco, fora de produção, está cadastrada para receber o teste.
              </p>
            ) : (
              drillCron.trim() &&
              drillScheduleEnabled &&
              !hasDrillConnection && <p className="text-2xs text-warning">Sem a conexão de teste, o teste agendado não roda.</p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onSave}
          disabled={isSavingSchedule || missingFolder}
          className="h-11 flex items-center justify-center gap-2 px-6 bg-primary text-primary-foreground rounded-[10px] font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 text-sm cursor-pointer"
        >
          <CalendarClock className={`w-4 h-4 ${isSavingSchedule ? 'animate-spin' : ''}`} />
          <span>{isSavingSchedule ? 'Salvando…' : 'Salvar agendamento'}</span>
        </button>
        {missingFolder ? (
          <span className="text-xs text-muted-foreground">Escolha a pasta de destino para poder salvar.</span>
        ) : (
          hasUnsavedChanges && <span className="text-xs text-warning">Alterações não salvas</span>
        )}
      </div>

      {scheduleSaveResult && !(scheduleSaveResult.success && hasUnsavedChanges) && (
        <div role="status" className={`p-3 rounded-xl border text-xs ${backupResultToneClass(scheduleSaveResult.success)}`}>
          {scheduleSaveResult.message}
        </div>
      )}
    </div>
  );
};
