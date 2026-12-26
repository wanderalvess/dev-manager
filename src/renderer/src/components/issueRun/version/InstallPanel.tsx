import React from 'react';
import { AlertCircle, Check, Download, Loader2 } from 'lucide-react';
import type { RoutineDownloadResult, RoutineItem } from '../../../../../shared/types';
import type { IssueRunVersion } from '../../../../../shared/issueRun';
import type { AzureInstallProgress } from '../../../../../shared/azureInstallProgress';
import { progressLabel, progressPercent } from '../../../utils/issueRunInstallProgress';
import {
  compareInstalled,
  INSTALLED_STATE_LABEL,
  installStages,
  type InstallPhase,
  type StageStatus
} from '../../../utils/issueRunVersion';

const INPUT =
  'w-full bg-card border border-input rounded-[10px] px-3 py-2 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring font-mono';
const CARD = 'rounded-2xl border border-border bg-card p-5';

const StageIcon: React.FC<{ status: StageStatus }> = ({ status }) => {
  if (status === 'active') return <Loader2 className="w-4 h-4 animate-spin text-primary" />;
  if (status === 'done') return <Check className="w-4 h-4 text-success" />;
  return <span className={`w-3 h-3 rounded-full ${status === 'skipped' ? 'bg-muted-foreground/40' : 'bg-muted'}`} />;
};

interface InstallPanelProps {
  targetVersion: string | null;
  routineCode?: string;
  needsRoutine: boolean;
  routineInput: string;
  onRoutineInput: (v: string) => void;
  manualVersion: string;
  manualInvalid: boolean;
  onManualVersion: (v: string) => void;
  phase: InstallPhase;
  progress: AzureInstallProgress | null;
  installResult: RoutineDownloadResult | null;
  error: string | null;
  installedRoutine?: RoutineItem;
  saved?: IssueRunVersion;
  onInstall: () => void;
  /** Texto do botão quando há outras rotinas marcadas para ir junto. */
  installLabel?: string;
  /** Outra instalação em andamento: trava o botão e os campos. */
  locked?: boolean;
  /** Cartão entre a instalação e a versão da máquina. */
  children?: React.ReactNode;
}

/** Coluna da direita: versão a instalar, progresso por estágio, versão que está na máquina e o que o fluxo já gravou. */
export const InstallPanel: React.FC<InstallPanelProps> = (p) => {
  const running = p.phase === 'running';
  const locked = running || Boolean(p.locked);
  const stages = installStages(p.phase, true, p.installResult?.backupPath, p.progress?.phase);
  const percent = running ? progressPercent(p.progress) : p.phase === 'done' ? 100 : 0;
  const installedVersion = p.installedRoutine?.fileVersion;
  const state = compareInstalled(installedVersion, p.targetVersion ?? undefined);

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto">
      <section className={CARD}>
        <p className="text-xs text-muted-foreground">{running ? 'Instalando' : 'Versão escolhida'}</p>
        {p.targetVersion ? (
          <p className="mt-0.5 text-foreground">
            <span className="font-mono text-lg font-bold">{p.targetVersion}</span>
            {p.routineCode && <span className="ml-2 text-sm">rotina {p.routineCode}</span>}
          </p>
        ) : (
          <p className="mt-0.5 text-sm text-foreground">Escolha uma versão na lista ou digite abaixo.</p>
        )}

        {p.needsRoutine && (
          <div className="mt-3">
            <label htmlFor="iv-routine" className="text-xs text-muted-foreground block mb-1.5">
              A issue não cita a rotina: qual é o código dela?
            </label>
            <input
              id="iv-routine"
              type="text"
              value={p.routineInput}
              disabled={locked}
              placeholder="Ex.: 316"
              onChange={(e) => p.onRoutineInput(e.target.value)}
              className={INPUT}
            />
            {p.routineInput.trim() !== '' && !p.routineCode && <p className="text-xs text-danger mt-1.5">Informe o código da rotina (2 a 4 números).</p>}
          </div>
        )}

        <button
          type="button"
          onClick={p.onInstall}
          disabled={locked || !p.targetVersion || !p.routineCode}
          className="mt-4 w-full h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} {p.installLabel ?? 'Baixar e instalar'}
        </button>

        {(running || p.phase === 'done' || p.phase === 'error') && (
          <div className="mt-4">
            <div
              className="h-2 rounded-full bg-muted overflow-hidden"
              role="progressbar"
              aria-label="Instalação da rotina"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent ?? undefined}
              aria-valuetext={running ? progressLabel(p.progress) : undefined}
            >
              <div
                className={`h-full bg-primary rounded-full transition-[width] ${percent === null ? 'w-1/3 animate-pulse' : ''}`}
                style={percent === null ? undefined : { width: `${percent}%` }}
              />
            </div>
            {running && (
              <p className="text-xs text-foreground mt-2" aria-live="polite">
                {progressLabel(p.progress)}
                {percent !== null && p.progress?.phase === 'downloading' ? ` (${percent}%)` : ''}
              </p>
            )}
            <ul className="mt-3 space-y-2.5">
              {stages.map((s) => (
                <li key={s.id} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <StageIcon status={s.status} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{s.label}</p>
                    <p className="text-xs text-muted-foreground">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {p.error && (
          <p className="mt-3 text-sm text-danger flex items-start gap-1.5" role="alert">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> {p.error}
          </p>
        )}
        {p.phase === 'done' && p.installResult?.success && (
          <p className="mt-3 text-sm text-success flex items-start gap-1.5">
            <Check className="w-4 h-4 mt-0.5 shrink-0" /> Instalada e gravada no fluxo.
          </p>
        )}

        <div className="mt-4 pt-4 border-t border-border">
          <label htmlFor="iv-manual" className="text-xs text-muted-foreground block mb-1.5">
            Ou digite a versão a testar
          </label>
          <input
            id="iv-manual"
            type="text"
            value={p.manualVersion}
            disabled={locked}
            placeholder="Ex.: 38.0.0.172"
            onChange={(e) => p.onManualVersion(e.target.value)}
            aria-invalid={p.manualInvalid}
            className={INPUT}
          />
          {p.manualInvalid && <p className="text-xs text-danger mt-1.5">Use quatro números separados por ponto, como 38.0.0.172.</p>}
        </div>
      </section>

      {p.children}

      <section className={CARD}>
        <p className="text-xs text-muted-foreground mb-2">Instalada hoje nesta máquina</p>
        {p.routineCode ? (
          installedVersion ? (
            <div className="flex items-center gap-3">
              <span className="font-mono font-bold text-foreground">{installedVersion}</span>
              {p.targetVersion && state !== 'unknown' && (
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full ${state === 'same' ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'}`}
                >
                  {INSTALLED_STATE_LABEL[state]}
                </span>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {p.installedRoutine ? 'O executável não informa a versão.' : `Rotina ${p.routineCode} não encontrada na pasta do Winthor.`}
            </p>
          )
        ) : (
          <p className="text-sm text-muted-foreground">{p.targetVersion ? 'Informe a rotina para ver o que está instalado.' : 'Escolha uma versão para ver o que está instalado.'}</p>
        )}
        <p className="text-xs text-muted-foreground mt-3">
          {p.saved
            ? `Gravada no fluxo: ${p.saved.version}${p.saved.skipped ? ' (já instalada, sem baixar)' : ''}.`
            : 'Depois de instalar, a versão testada entra na evidência e no comentário do Jira.'}
        </p>
      </section>
    </div>
  );
};
