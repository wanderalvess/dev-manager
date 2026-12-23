import React from 'react';
import { AppWindow, Hammer, Sparkles } from 'lucide-react';
import type { KarafWtaStatusResult } from '../../../../shared/types';
import { getKarafWtaBadgeInfo } from '../../utils/routineLaunchUiUtils';
import { DEFAULT_WTA_URL } from '../../utils/routinesPageUtils';
import { SECONDARY_CLASS } from './areaUi';

interface RoutinesHeaderProps {
  appPath: string;
  shortcutsCount: number;
  winthorStartActive: boolean;
  karafStatus: KarafWtaStatusResult | null;
  isCheckingKaraf: boolean;
  onOpenShortcuts: () => void;
  onOpenDelphiBuild: () => void;
  onOpenTour: () => void;
}

export const RoutinesHeader: React.FC<RoutinesHeaderProps> = ({ appPath, shortcutsCount, winthorStartActive, karafStatus, isCheckingKaraf, onOpenShortcuts, onOpenDelphiBuild, onOpenTour }) => {
  const badge = getKarafWtaBadgeInfo(karafStatus, isCheckingKaraf, winthorStartActive);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 shrink-0">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground" data-tour="catalogo-rotinas">Rotinas</h1>
          <button
            type="button"
            onClick={onOpenTour}
            className="h-7 w-7 -ml-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center cursor-pointer"
            title="Rever o tour guiado desta página"
            aria-label="Rever o tour guiado desta página"
          >
            <Sparkles className="w-3.5 h-3.5" />
          </button>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.colorClass}`} title={badge.tooltip}>{badge.label}</span>
          <span className="font-mono text-xs text-muted-foreground">{karafStatus?.wtaUrl || DEFAULT_WTA_URL}</span>
          <span
            className="text-xs text-muted-foreground"
            title={winthorStartActive ? 'As rotinas abrem pelo serviço local do WinThor (DataSnap), já autenticadas' : 'As rotinas abrem direto pelo executável'}
          >
            WinThor Start {winthorStartActive ? 'ativo' : 'desativado'}
          </span>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          Pasta das rotinas: <span className="font-mono text-foreground">{appPath || 'não configurada'}</span>
        </p>
      </div>
      <button type="button" onClick={onOpenShortcuts} className={SECONDARY_CLASS} title="Programas do seu computador para abrir daqui">
        <AppWindow className="w-4 h-4 text-muted-foreground" /> Atalhos{shortcutsCount > 0 && ` (${shortcutsCount})`}
      </button>
      <button type="button" onClick={onOpenDelphiBuild} className={SECONDARY_CLASS} title="Compilar um projeto Delphi (.dproj) e, se quiser, publicar e abrir o executável">
        <Hammer className="w-4 h-4 text-muted-foreground" /> Build Delphi
      </button>
    </div>
  );
};
