import React from 'react';
import { APM_CRITICAL_MS, APM_FAST_MS, APM_SLOW_MS } from '../../../../shared/apmThresholds';
import type { LatencyBracket, LatencySeverity, LatencySpectrumData } from '../../utils/apmUiUtils';

export interface ApmLatencySpectrumProps {
  spectrum: LatencySpectrumData;
  selected: LatencyBracket;
  onToggle: (bracket: LatencySeverity) => void;
}

const BANDS: { bracket: LatencySeverity; label: string; dot: string }[] = [
  { bracket: 'FAST', label: `até ${APM_FAST_MS} ms`, dot: 'bg-success' },
  { bracket: 'NORMAL', label: `${APM_FAST_MS} a ${APM_SLOW_MS} ms`, dot: 'bg-info' },
  { bracket: 'SLOW', label: `${APM_SLOW_MS} ms a ${APM_CRITICAL_MS / 1000} s`, dot: 'bg-warning' },
  { bracket: 'CRITICAL', label: `mais de ${APM_CRITICAL_MS / 1000} s`, dot: 'bg-danger' }
];

/** Faixas de duração: quantos traces há em cada uma e o filtro por elas. */
export const ApmLatencySpectrum: React.FC<ApmLatencySpectrumProps> = ({ spectrum, selected, onToggle }) => (
  <div role="group" aria-label="Duração" className="flex flex-wrap items-center gap-1">
    {BANDS.map(({ bracket, label, dot }) => (
      <button
        key={bracket}
        type="button"
        aria-pressed={selected === bracket}
        onClick={() => onToggle(bracket)}
        className={`h-7 px-2 rounded-lg border text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
          selected === bracket
            ? 'bg-primary/15 border-primary/40 text-primary font-semibold'
            : 'bg-card border-border text-muted-foreground hover:text-foreground'
        }`}
      >
        <span className={`w-2 h-2 rounded-full ${dot}`} aria-hidden="true" />
        {label}
        <span className="tabular-nums font-semibold">{spectrum[bracket]}</span>
      </button>
    ))}
  </div>
);
