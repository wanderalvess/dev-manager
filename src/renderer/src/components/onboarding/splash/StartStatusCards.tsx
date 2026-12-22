import React from 'react';
import { Monitor, Plus, Server } from 'lucide-react';
import type { StartScreenData } from './useStartScreenData';
import { ENV_STATE_LABEL, envState, formatUptime, type EnvState } from './startScreenUtils';
import { gaugeTone, type GaugeTone } from './startHomeUtils';
import { START_CARD, START_ROW } from './startCardStyles';
import { StartCardHeader } from './StartCardHeader';

const STATE_DOT: Record<EnvState, string> = {
  up: 'bg-success',
  partial: 'bg-warning',
  down: 'bg-muted-foreground/50'
};
const STATE_TEXT: Record<EnvState, string> = {
  up: 'text-success',
  partial: 'text-warning',
  down: 'text-muted-foreground'
};

/** Bolinha "ao vivo" ao lado do título de um cartão que se atualiza sozinho. */
const LiveDot: React.FC = () => <span aria-hidden="true" className="w-2 h-2 rounded-full bg-success animate-pulse motion-reduce:animate-none shrink-0" />;

/** Um container do ambiente (banco, WTA, WSH) como etiqueta: acesa quando está rodando. */
const ServicePill: React.FC<{ label: string; state?: string }> = ({ label, state }) => {
  if (!state) return null;
  const on = state === 'running';
  return (
    <span
      title={`${label}: ${on ? 'rodando' : state}`}
      className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold leading-none ${on ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground/70'}`}
    >
      {label}
    </span>
  );
};

export const StartEnvCard: React.FC<{
  data: StartScreenData;
  onOpenTab?: (tab: string) => void;
  className?: string;
}> = ({ data, onOpenTab, className = '' }) => {
  const envs = data.envs ?? [];
  const canCreate = !!onOpenTab && !data.disabledModules.includes('winthor');
  const states = envs.map(envState);
  const upCount = states.filter((s) => s === 'up').length;
  return (
    <article aria-label="Ambientes WinThor" className={`${START_CARD} @container ${className}`}>
      <StartCardHeader icon={Server} title="Ambientes">
        {envs.length > 0 && (
          <span className="shrink-0 text-2xs text-muted-foreground tabular-nums">
            <strong className="text-foreground">{upCount}</strong> de {envs.length} no ar
          </span>
        )}
      </StartCardHeader>
      {data.envs === null ? (
        <p className="m-0 text-xs sm:text-sm text-muted-foreground">Procurando na distro WSL...</p>
      ) : envs.length === 0 ? (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 text-center rounded-xl border border-dashed border-border bg-muted/40 p-4 [@media(max-height:800px)]:p-3">
          <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Server className="w-5 h-5" aria-hidden="true" />
          </span>
          <p className="m-0 mt-1 text-sm font-semibold">Nenhum ambiente por aqui</p>
          <p className="m-0 text-xs text-muted-foreground leading-relaxed">Sem WinThor nesta máquina, ou o WSL está desligado.</p>
          {canCreate && (
            <button
              type="button"
              onClick={() => onOpenTab?.('winthor')}
              className="mt-1.5 h-8 px-3 rounded-lg border border-primary/30 bg-card text-xs font-semibold text-primary flex items-center gap-1.5 cursor-pointer transition-colors hover:bg-primary/10"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Criar um ambiente
            </button>
          )}
        </div>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-1.5 min-w-0">
          {envs.slice(0, 4).map((e, i) => {
            const state = states[i];
            return (
              <li key={e.name} className={START_ROW}>
                <span className={`w-2 h-2 rounded-full shrink-0 ${STATE_DOT[state]}`} aria-hidden="true" />
                <span className="font-mono text-xs font-bold truncate">{e.name}</span>
                <span className="ml-auto hidden @[20rem]:flex items-center gap-1 shrink-0">
                  <ServicePill label="ORA" state={e.oracle?.state} />
                  <ServicePill label="WTA" state={e.wta?.state} />
                  <ServicePill label="WSH" state={e.wsh?.state} />
                </span>
                <span className={`ml-auto @[20rem]:ml-0 w-14 text-right text-2xs font-semibold shrink-0 ${STATE_TEXT[state]}`}>{ENV_STATE_LABEL[state]}</span>
              </li>
            );
          })}
          {envs.length > 4 && <li className="text-2xs text-muted-foreground px-1">+{envs.length - 4} mais</li>}
        </ul>
      )}
      {envs.length > 0 && (
        <p className="m-0 mt-auto pt-1 hidden @[20rem]:flex items-center gap-1.5 text-2xs text-muted-foreground">
          <span className="px-1.5 py-0.5 rounded bg-success/15 text-success font-mono text-[10px] font-bold leading-none">WTA</span>
          etiqueta acesa: container rodando
        </p>
      )}
    </article>
  );
};

const GAUGE_STROKE: Record<GaugeTone, string> = {
  normal: 'stroke-primary',
  warning: 'stroke-[var(--start-gauge-warning)]',
  danger: 'stroke-[var(--start-gauge-danger)]'
};

const Gauge: React.FC<{ label: string; percent: number; detail?: string }> = ({ label, percent, detail }) => {
  const p = Math.min(100, Math.max(0, Math.round(percent)));
  return (
    <div
      className="flex flex-col items-center gap-1 min-w-0"
      role="meter"
      aria-label={label}
      aria-valuenow={p}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="relative w-[84px] h-[84px] [@media(max-height:800px)]:w-[76px] [@media(max-height:800px)]:h-[76px]">
        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90" aria-hidden="true">
          <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth="3" className="stroke-muted" />
          <circle
            cx="18"
            cy="18"
            r="15.9"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            className={`${GAUGE_STROKE[gaugeTone(p)]} transition-[stroke-dasharray] duration-700`}
            strokeDasharray={`${p} ${100 - p}`}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xl font-bold tabular-nums">
          {p}
          <span className="text-xs text-muted-foreground">%</span>
        </span>
      </div>
      <span className="text-xs font-semibold">{label}</span>
      <span className="h-4 text-2xs text-muted-foreground tabular-nums whitespace-nowrap">{detail}</span>
    </div>
  );
};

export const StartPcCard: React.FC<{
  data: StartScreenData;
  className?: string;
}> = ({ data, className = '' }) => {
  const m = data.metrics;
  return (
    <article aria-label="Este PC" className={`${START_CARD} ${className}`}>
      <StartCardHeader icon={Monitor} title={`Este PC${data.appInfo?.osHostname ? ` · ${data.appInfo.osHostname}` : ''}`}>
        {m && <LiveDot />}
      </StartCardHeader>
      {m ? (
        <>
          <div className="flex-1 min-h-0 grid grid-cols-2 gap-2 items-center">
            <Gauge label="Processador" percent={m.cpuUsagePercent} />
            <Gauge
              label="Memória"
              percent={m.memUsagePercent}
              detail={`${(m.usedMemMb / 1024).toFixed(1)} / ${(m.totalMemMb / 1024).toFixed(1)} GB`}
            />
          </div>
          <p className="m-0 self-center max-w-full px-2.5 py-1 rounded-full bg-muted/70 text-2xs text-muted-foreground tabular-nums truncate">
            ligado há {formatUptime(m.uptimeSeconds)}
          </p>
        </>
      ) : (
        <p className="m-0 text-xs text-muted-foreground">Lendo o processador e a memória...</p>
      )}
    </article>
  );
};
