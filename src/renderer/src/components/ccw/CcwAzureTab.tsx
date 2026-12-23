import React, { useId, type ReactNode } from 'react';
import { Cloud, Loader2, Search, ShieldCheck, FolderOpen, Check } from 'lucide-react';
import type { AzureRoutineBuildsResult, AzureRoutineRelease } from '../../../../shared/types';
import type { AzureBranchFilterKey, AzureBranchKind } from '../../../../shared/azureBranchFilter';
import { AzureBranchFilterBar } from './AzureBranchFilterBar';
import { azureStageTone, formatAzureBuildDate, type AzureStageTone } from '../../utils/ccwModalUtils';

const STAGE_TONE_CLASS: Record<AzureStageTone, string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
  muted: 'bg-muted/60 text-muted-foreground'
};

interface CcwAzureTabProps {
  /** Busca pela issue pai (bloco próprio, antes do código da rotina). */
  issueSearch?: ReactNode;
  routineInput: string;
  onRoutineInputChange: (v: string) => void;
  version: string;
  onVersionChange: (v: string) => void;
  onSelectRelease: (release: AzureRoutineRelease) => void;
  backupExisting: boolean;
  onBackupExistingChange: (v: boolean) => void;
  buildsResult: AzureRoutineBuildsResult | null;
  /** Releases e builds já filtradas pelo botão de branch escolhido. */
  branchView: {
    releases: AzureRoutineRelease[];
    builds: AzureRoutineBuildsResult['builds'];
    hiddenCount: number;
    filters: AzureBranchKind[];
  };
  branchKey: AzureBranchFilterKey;
  onBranchKeyChange: (key: AzureBranchFilterKey) => void;
  isLoadingBuilds: boolean;
  isInstalling: boolean;
  onSearch: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const CcwAzureTab: React.FC<CcwAzureTabProps> = ({
  issueSearch,
  routineInput,
  onRoutineInputChange,
  version,
  onVersionChange,
  onSelectRelease,
  backupExisting,
  onBackupExistingChange,
  buildsResult,
  branchView,
  branchKey,
  onBranchKeyChange,
  isLoadingBuilds,
  isInstalling,
  onSearch,
  onSubmit
}) => {
  // O detalhe da rotina e a janela podem estar abertos juntos: o id fixo ligaria o rótulo ao campo do outro
  const uid = useId();
  const builds = branchView.builds;
  const releases = branchView.releases;
  const canInstall = Boolean(routineInput.trim() && version.trim()) && !isInstalling;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 @4xl:grid-cols-[5fr_6fr] gap-4 @4xl:gap-5 items-start">
        {/* Coluna do pedido: o que baixar */}
        <div className="space-y-4 min-w-0">
          <p className="text-2xs text-muted-foreground leading-relaxed">
            Baixa a rotina direto do Azure DevOps. A versão liberada é a da <strong>release</strong> (estágios da CCW: Suporte,
            Corrente, Produção) e o download sai da build dela. Escolha uma da lista ou digite a que o desenvolvedor informou na
            issue, com ou sem o <code>#</code>. Vale para rotinas do WinThor e para a 2030 (PDV).
          </p>

          {issueSearch}

          <div className="grid grid-cols-1 @lg:grid-cols-3 gap-3">
            <div className="@lg:col-span-2 space-y-1.5">
              <label htmlFor={`${uid}-azure-routine-input`} className="text-xs font-bold text-foreground">
                Código da Rotina <span className="text-primary">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  id={`${uid}-azure-routine-input`}
                  type="text"
                  required
                  placeholder="Ex: 132, PCSIS132 ou 2030 (PDV)"
                  value={routineInput}
                  onChange={(e) => onRoutineInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onSearch();
                    }
                  }}
                  className="flex-1 min-w-0 bg-card border border-input rounded-[10px] px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring font-mono"
                />
                <button
                  type="button"
                  onClick={onSearch}
                  disabled={isLoadingBuilds || !routineInput.trim()}
                  className="shrink-0 whitespace-nowrap px-3 py-2 bg-card border border-border hover:bg-muted rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isLoadingBuilds ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  <span>Buscar versões</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`${uid}-azure-version-input`} className="text-xs font-bold text-foreground">
                Versão liberada <span className="text-primary">*</span>
              </label>
              <input
                id={`${uid}-azure-version-input`}
                type="text"
                required
                placeholder="Ex: 30.1.2.45"
                value={version}
                onChange={(e) => onVersionChange(e.target.value)}
                className="w-full bg-card border border-input rounded-[10px] px-3 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring font-mono"
              />
            </div>
          </div>

          {buildsResult?.destinationDir && (
            <div className="flex items-start gap-2 text-2xs text-muted-foreground font-mono break-all">
              <FolderOpen className="w-3.5 h-3.5 shrink-0 mt-px text-info" />
              <span>
                Destino ({buildsResult.kind === 'pdv' ? 'PDV' : 'WinThor'}):{' '}
                <span className="text-foreground font-semibold">{buildsResult.destinationDir}</span>
                {buildsResult.deliveredAs === 'package' ? ' — pacote .zip extraído na pasta' : ` — ${buildsResult.pipelineName}.PC`}
              </span>
            </div>
          )}
        </div>

        {/* Coluna das versões encontradas */}
        <div className="space-y-4 min-w-0">
          {!buildsResult?.success && (
            <div className="rounded-xl border border-dashed border-border min-h-40 @4xl:min-h-[22rem] flex flex-col items-center justify-center gap-2 p-6 text-center">
              {isLoadingBuilds ? (
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              ) : (
                <Search className="w-6 h-6 text-muted-foreground" />
              )}
              <p className="text-xs text-muted-foreground max-w-xs">
                {isLoadingBuilds
                  ? 'Buscando releases e builds no Azure...'
                  : buildsResult?.message || 'Informe a rotina e clique em "Buscar versões" para ver as releases e builds aqui.'}
              </p>
            </div>
          )}

          {buildsResult?.success && (
            <AzureBranchFilterBar
              value={branchKey}
              onChange={onBranchKeyChange}
              filters={branchView.filters}
              hiddenCount={branchView.hiddenCount}
            />
          )}

          {buildsResult?.success && releases.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-foreground">
                Releases liberadas de {buildsResult.releaseDefinitionName} ({releases.length})
              </span>
              <ul className="max-h-56 @4xl:max-h-[24vh] overflow-y-auto rounded-xl border border-border divide-y divide-border/60">
                {releases.map((r) => {
                  const selected = r.version === version.trim();
                  return (
                    <li key={r.releaseId}>
                      <button
                        type="button"
                        onClick={() => onSelectRelease(r)}
                        className={`w-full px-3 py-2 flex flex-col gap-1 text-left text-xs cursor-pointer transition-colors ${
                          selected ? 'bg-primary/10' : 'hover:bg-muted/40'
                        }`}
                      >
                        <span className="flex items-center gap-3 w-full">
                          <span className="w-4 shrink-0">{selected && <Check className="w-4 h-4 text-primary" />}</span>
                          <span className="shrink-0 font-mono font-bold text-foreground">{r.version}</span>
                          <span className="shrink-0 text-2xs text-muted-foreground">{r.name}</span>
                          <span className="shrink-0 text-2xs text-muted-foreground">{formatAzureBuildDate(r.createdOn)}</span>
                          <span className="text-2xs text-muted-foreground truncate ml-auto">
                            {[r.createdBy, r.branch].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        <span className="flex flex-wrap gap-1 pl-7">
                          {r.stages.map((s) => (
                            <span
                              key={s.name}
                              title={`${s.name}: ${s.status || 'sem status'}`}
                              className={`text-2xs font-semibold px-1.5 py-0.5 rounded ${STAGE_TONE_CLASS[azureStageTone(s.status)]}`}
                            >
                              {s.name}
                            </span>
                          ))}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {buildsResult?.success && buildsResult.buildsMessage && (
            <p className="text-2xs text-muted-foreground">Builds: {buildsResult.buildsMessage}</p>
          )}
          {buildsResult?.success && buildsResult.releasesMessage && (
            <p className="text-2xs text-muted-foreground">Releases: {buildsResult.releasesMessage}</p>
          )}

          {buildsResult?.success && (builds.length > 0 || releases.length === 0) && (
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-foreground">
                Builds do pipeline {buildsResult.pipelineName} ({builds.length})
              </span>
              {builds.length === 0 ? (
                <p className="text-2xs text-muted-foreground">
                  {branchView.hiddenCount > 0
                    ? 'Nenhuma build nas branches escolhidas. Use "Mostrar todas as branches" para ver as demais.'
                    : buildsResult.message || 'Nenhuma build concluída com sucesso.'}
                </p>
              ) : (
                <ul className="max-h-48 @4xl:max-h-[34vh] overflow-y-auto rounded-xl border border-border divide-y divide-border/60">
                  {builds.map((b) => {
                    const selected = b.version === version.trim();
                    return (
                      <li key={b.buildId}>
                        <button
                          type="button"
                          onClick={() => onVersionChange(b.version)}
                          className={`w-full px-3 py-2 flex items-center gap-3 text-left text-xs cursor-pointer transition-colors ${
                            selected ? 'bg-primary/10' : 'hover:bg-muted/40'
                          }`}
                        >
                          <span className="w-4 shrink-0">{selected && <Check className="w-4 h-4 text-primary" />}</span>
                          <span className="font-mono font-bold text-foreground">{b.version}</span>
                          <span className="text-2xs text-muted-foreground">{formatAzureBuildDate(b.finishTime)}</span>
                          <span className="text-2xs text-muted-foreground truncate ml-auto">
                            {[b.requestedFor, b.sourceBranch].filter(Boolean).join(' · ')}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="pt-3 border-t border-border/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id={`${uid}-azureBackupExistingCheck`}
            checked={backupExisting}
            onChange={(e) => onBackupExistingChange(e.target.checked)}
            className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
          />
          <label htmlFor={`${uid}-azureBackupExistingCheck`} className="text-xs text-foreground flex items-center gap-1.5 cursor-pointer">
            <ShieldCheck className="w-4 h-4 text-success" />
            <span>Criar backup automático (.bak) do que for substituído</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={!canInstall}
          className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
        >
          {isInstalling ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Baixando &amp; Instalando...</span>
            </>
          ) : (
            <>
              <Cloud className="w-4 h-4" />
              <span>Baixar do Azure e Instalar</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
