import React, { useId } from 'react';
import { DownloadCloud, ShieldCheck, Loader2, RefreshCw } from 'lucide-react';
import { DEFAULT_CCW_WINTHOR_CYCLES, DEFAULT_CCW_WINTHOR_VERSION } from '../../../../shared/ccwRoutineCommon';
import { CcwDestination } from './CcwDestination';

interface CcwDownloadTabProps {
  appPath: string;
  routineInput: string;
  onRoutineInputChange: (v: string) => void;
  normalized: { baseName?: string; code?: string | number | null };
  winthorVersion: string;
  onWinthorVersionChange: (v: string) => void;
  cycles?: string[];
  isLoadingCycles?: boolean;
  onReloadCycles?: () => void;
  targetModule: string;
  onTargetModuleChange: (v: string) => void;
  customDownloadUrl: string;
  onCustomDownloadUrlChange: (v: string) => void;
  estimatedDownloadUrl: string;
  backupExisting: boolean;
  onBackupExistingChange: (v: boolean) => void;
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  /** Sem a pasta das rotinas configurada não há onde instalar. */
  canInstall: boolean;
  onNavigateToSettings?: () => void;
}

export const CcwDownloadTab: React.FC<CcwDownloadTabProps> = ({
  appPath,
  routineInput,
  onRoutineInputChange,
  normalized,
  winthorVersion,
  onWinthorVersionChange,
  cycles,
  isLoadingCycles,
  onReloadCycles,
  targetModule,
  onTargetModuleChange,
  customDownloadUrl,
  onCustomDownloadUrlChange,
  estimatedDownloadUrl,
  backupExisting,
  onBackupExistingChange,
  isSubmitting,
  onSubmit,
  canInstall,
  onNavigateToSettings
}) => {
  // O detalhe da rotina e a janela podem estar abertos juntos: o id fixo ligaria o rótulo ao campo do outro
  const uid = useId();
  const effectiveCycles = cycles && cycles.length > 0
    ? cycles
    : DEFAULT_CCW_WINTHOR_CYCLES.map((c) => c.value);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 @lg:grid-cols-3 gap-3">
        <div className="@lg:col-span-2 space-y-1.5">
          <label htmlFor={`${uid}-routine`} className="text-xs font-bold text-foreground">
            Código ou nome da rotina <span className="text-primary">*</span>
          </label>
          <input
            id={`${uid}-routine`}
            type="text"
            required
            placeholder="Ex: 132, PCSIS132, PC1406, PCINFTAB"
            value={routineInput}
            onChange={(e) => onRoutineInputChange(e.target.value)}
            className="w-full bg-card border border-input rounded-[10px] px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring font-mono"
          />
          {normalized.baseName && (
            <p className="text-2xs text-muted-foreground font-mono">
              Identificado como: <span className="text-primary font-bold">{normalized.baseName}.EXE</span>
              {normalized.code && ` (Rotina ${normalized.code})`}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor={`${uid}-version`} className="text-xs font-bold text-foreground">
              Versão do WinThor
            </label>
            {onReloadCycles && (
              <button
                type="button"
                onClick={onReloadCycles}
                disabled={isLoadingCycles}
                title="Buscar na CCW as versões disponíveis"
                className="text-muted-foreground hover:text-foreground text-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingCycles ? 'animate-spin text-primary' : ''}`} />
                <span>Reler versões</span>
              </button>
            )}
          </div>
          <div className="relative">
            <input
              id={`${uid}-version`}
              type="text"
              list={`${uid}-cycles`}
              placeholder={DEFAULT_CCW_WINTHOR_VERSION}
              value={winthorVersion}
              onChange={(e) => onWinthorVersionChange(e.target.value)}
              className="w-full bg-card border border-input rounded-[10px] px-3 py-2.5 text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring font-mono"
            />
            <datalist id={`${uid}-cycles`}>
              {effectiveCycles.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 @lg:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor={`${uid}-module`} className="text-xs font-bold text-foreground">
            Pasta do módulo (opcional)
          </label>
          <input
            id={`${uid}-module`}
            type="text"
            placeholder="MOD-001"
            value={targetModule}
            onChange={(e) => onTargetModuleChange(e.target.value)}
            className="w-full bg-card border border-input rounded-[10px] px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring font-mono"
          />
          <p className="text-2xs text-muted-foreground">
            Vazio usa a pasta onde a rotina já está ou a do código dela.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={`${uid}-url`} className="text-xs font-bold text-foreground">
            Outro endereço de download (opcional)
          </label>
          <input
            id={`${uid}-url`}
            type="url"
            placeholder="Vazio baixa da CCW"
            value={customDownloadUrl}
            onChange={(e) => onCustomDownloadUrlChange(e.target.value)}
            className="w-full bg-card border border-input rounded-[10px] px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring font-mono"
          />
          {estimatedDownloadUrl && (
            <p className="text-2xs text-muted-foreground truncate" title={estimatedDownloadUrl}>
              CCW: {estimatedDownloadUrl}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <input
          type="checkbox"
          id={`${uid}-backupExistingCheck`}
          checked={backupExisting}
          onChange={(e) => onBackupExistingChange(e.target.checked)}
          className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
        />
        <label htmlFor={`${uid}-backupExistingCheck`} className="text-xs text-foreground flex items-center gap-1.5 cursor-pointer">
          <ShieldCheck className="w-4 h-4 text-success" />
          <span>Criar backup automático (.bak) do executável anterior antes de substituir</span>
        </label>
      </div>

      <div className="pt-3 border-t border-border/80 flex flex-wrap items-center justify-between gap-3">
        <CcwDestination appPath={appPath} onNavigateToSettings={onNavigateToSettings} />
        <button
          type="submit"
          disabled={isSubmitting || !routineInput.trim() || !canInstall}
          className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Baixando &amp; Atualizando...</span>
            </>
          ) : (
            <>
              <DownloadCloud className="w-4 h-4" />
              <span>Baixar e Atualizar</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
