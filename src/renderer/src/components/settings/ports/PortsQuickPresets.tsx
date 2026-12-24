import React from 'react';
import type { MonitoredPortConfig } from '../../../../../shared/types';
import { QUICK_PORT_PRESETS } from '../../../utils/portsTabUtils';
import { SETTINGS_BUTTON_CLASS } from '../SettingsCard';

interface PortsQuickPresetsProps {
  ports: MonitoredPortConfig[];
  onAddPort: (port?: number, label?: string) => void;
}

/** Portas comuns que ainda não estão na lista, para adicionar com um clique. */
export const PortsQuickPresets: React.FC<PortsQuickPresetsProps> = ({ ports, onAddPort }) => {
  const missing = QUICK_PORT_PRESETS.filter((preset) => !ports.some((p) => p.port === preset.port));
  if (missing.length === 0) return null;
  return (
    <div className="space-y-2">
      <p id="ports-presets-label" className="text-xs text-muted-foreground">
        Adicionar uma porta comum:
      </p>
      <div role="group" aria-labelledby="ports-presets-label" className="flex flex-wrap gap-2">
        {missing.map((preset) => (
          <button key={preset.port} type="button" onClick={() => onAddPort(preset.port, preset.label)} className={SETTINGS_BUTTON_CLASS}>
            <span className="font-mono">{preset.port}</span>
            <span className="font-normal text-muted-foreground">{preset.buttonLabel}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
