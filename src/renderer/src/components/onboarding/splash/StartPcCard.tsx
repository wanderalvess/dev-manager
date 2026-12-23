import React from 'react';
import { Monitor } from 'lucide-react';
import type { StartScreenData } from './useStartScreenData';
import { formatUptime } from './startScreenUtils';
import { gaugeTone, type GaugeTone } from './startHomeUtils';
import { START_CARD } from './startCardStyles';
import { StartCardHeader } from './StartCardHeader';

/** Bolinha "ao vivo" ao lado do título de uma célula que se atualiza sozinha. */
const LiveDot: React.FC = () => <span aria-hidden="true" className="w-2 h-2 rounded-full bg-success animate-pulse motion-reduce:animate-none shrink-0" />;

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
      <div className="relative w-26 h-26 [@media(max-height:800px)]:w-16 [@media(max-height:800px)]:h-16">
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
