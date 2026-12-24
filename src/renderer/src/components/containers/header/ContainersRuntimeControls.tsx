import React from 'react';
import { RotateCw, Terminal, Power } from 'lucide-react';
import type { WslDistroInfo } from '../../../../../shared/types';

interface ContainersRuntimeControlsProps {
  selectedDistro: string;
  availableDistros: WslDistroInfo[];
  isSwitchingDistro: boolean;
  isOpeningWslTerminal: boolean;
  isTerminatingDistro: boolean;
  onSelectDistro: (distro: string) => void;
  onOpenWslTerminal: (distro?: string) => void;
  onTerminateDistro: (distro?: string) => void;
}

/** Qual Docker a tela mostra (o do Windows ou o de uma distro) e o terminal e o desligar da distro escolhida. */
export const ContainersRuntimeControls: React.FC<ContainersRuntimeControlsProps> = ({
  selectedDistro,
  availableDistros,
  isSwitchingDistro,
  isOpeningWslTerminal,
  isTerminatingDistro,
  onSelectDistro,
  onOpenWslTerminal,
  onTerminateDistro
}) => (
  <div className="flex items-center bg-card border border-border rounded-lg h-9 px-3 text-[13px]">
    <label className="flex items-center">
      <span className="text-muted-foreground mr-1.5">Runtime</span>
      <select
        value={selectedDistro}
        onChange={(e) => onSelectDistro(e.target.value)}
        disabled={isSwitchingDistro}
        className="bg-transparent text-foreground font-medium text-[13px] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded cursor-pointer pr-1"
      >
        <option value="" className="bg-card text-foreground">
          Windows Host (Nativo)
        </option>
        {availableDistros.map((d) => (
          <option key={d.name} value={d.name} className="bg-card text-foreground">
            WSL: {d.name} {d.state === 'Running' ? '●' : '○'}
          </option>
        ))}
      </select>
    </label>
    {isSwitchingDistro && <RotateCw className="w-3 h-3 animate-spin text-primary ml-1" />}

    {selectedDistro && (
      <div className="flex items-center gap-1 ml-1 pl-1 border-l border-border/60">
        <button
          type="button"
          onClick={() => onOpenWslTerminal()}
          disabled={isOpeningWslTerminal}
          title={`Abrir terminal WSL na distro ${selectedDistro}`}
          aria-label={`Abrir terminal WSL na distro ${selectedDistro}`}
          className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
        >
          <Terminal className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onTerminateDistro()}
          disabled={isTerminatingDistro}
          title={`Desligar a distro ${selectedDistro} (wsl --terminate)`}
          aria-label={`Desligar a distro ${selectedDistro} (wsl --terminate)`}
          className="p-1 rounded text-muted-foreground hover:text-danger hover:bg-danger/10 transition cursor-pointer"
        >
          <Power className={`w-3.5 h-3.5 ${isTerminatingDistro ? 'animate-spin text-danger' : ''}`} />
        </button>
      </div>
    )}
  </div>
);
