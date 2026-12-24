import React, { useId } from 'react';
import { Archive, Download, RotateCw, Trash2 } from 'lucide-react';
import type { WslDistroInfo } from '../../../../../shared/types';
import { canExportSnapshot } from '../../../utils/wslSnapshotsModalUtils';

interface WslSnapshotExportPanelProps {
  availableDistros: WslDistroInfo[];
  distro: string;
  exportPath: string;
  exporting: boolean;
  unregistering: string | null;
  onDistroChange: (distro: string) => void;
  onExportPathChange: (value: string) => void;
  onExport: () => void;
  onUnregister: (distro: string) => Promise<void> | void;
}

const LABEL = 'text-2xs font-semibold text-muted-foreground block mb-1';
const INPUT =
  'w-full bg-background border border-input/80 rounded-[10px] px-2.5 py-2.5 text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring';

/** Exportar a distro para .tar e, num bloco à parte, excluir a distro escolhida. */
export const WslSnapshotExportPanel: React.FC<WslSnapshotExportPanelProps> = ({
  availableDistros,
  distro,
  exportPath,
  exporting,
  unregistering,
  onDistroChange,
  onExportPathChange,
  onExport,
  onUnregister
}) => {
  const id = useId();
  return (
    <>
      <div className="p-4 bg-muted/20 border border-border/80 rounded-xl space-y-3">
        <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
          <Archive className="w-3.5 h-3.5 text-warning" />
          Exportar backup de uma distro
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${id}-distro`} className={LABEL}>
              Distro
            </label>
            <select id={`${id}-distro`} value={distro} onChange={(e) => onDistroChange(e.target.value)} className={`${INPUT} cursor-pointer`}>
              <option value="">Selecione a distro WSL...</option>
              {availableDistros.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name} ({d.state})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${id}-path`} className={LABEL}>
              Arquivo .tar de destino
            </label>
            <input
              id={`${id}-path`}
              type="text"
              value={exportPath}
              onChange={(e) => onExportPathChange(e.target.value)}
              placeholder="Ex: C:\WSL\snapshots\backup.tar"
              className={`${INPUT} font-mono`}
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onExport}
            disabled={exporting || !canExportSnapshot(distro, exportPath)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-warning hover:bg-warning/90 text-background rounded-lg text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
          >
            {exporting ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            {exporting ? 'Exportando…' : 'Exportar .tar'}
          </button>
        </div>
      </div>

      {distro && (
        <div className="p-4 border border-danger/30 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Excluir <strong className="text-foreground">{distro}</strong> apaga o disco dela, com containers, bancos e arquivos.
          </p>
          <button
            type="button"
            onClick={() => onUnregister(distro)}
            disabled={unregistering !== null || exporting}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-danger/10 hover:bg-danger/20 text-danger rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {unregistering === distro ? 'Excluindo…' : 'Excluir distro'}
          </button>
        </div>
      )}
    </>
  );
};
