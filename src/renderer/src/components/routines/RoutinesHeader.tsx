import React from 'react';
import { AppWindow, Hammer } from 'lucide-react';
import type { KarafWtaStatusResult } from '../../../../shared/types';
import { getKarafWtaBadgeInfo } from '../../utils/routineLaunchUiUtils';
import { DEFAULT_WTA_URL } from '../../utils/routinesPageUtils';
import { UI_BUTTON_CLASS } from '../ui/LoadState';
import { PageHeader } from '../ui/PageHeader';

interface RoutinesHeaderProps {
  appPath: string;
  shortcutsCount: number;
  winthorStartActive: boolean;
  karafStatus: KarafWtaStatusResult | null;
  isCheckingKaraf: boolean;
  /** O aviso logo abaixo já diz que o WTA não responde: o selo repetiria a mesma coisa. */
  hideStatus: boolean;
  onOpenShortcuts: () => void;
  onOpenDelphiBuild: () => void;
  onOpenTour: () => void;
}

export const RoutinesHeader: React.FC<RoutinesHeaderProps> = ({ appPath, shortcutsCount, winthorStartActive, karafStatus, isCheckingKaraf, hideStatus, onOpenShortcuts, onOpenDelphiBuild, onOpenTour }) => {
  const badge = getKarafWtaBadgeInfo(karafStatus, isCheckingKaraf, winthorStartActive);
  return (
    <PageHeader
      page="routines"
      tourId="catalogo-rotinas"
      onOpenTour={onOpenTour}
      status={hideStatus ? undefined : <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.colorClass}`} title={badge.tooltip}>{badge.label}</span>}
      description={
        <span className="break-all">
          {appPath && <><span className="font-mono text-foreground" title="Pasta das rotinas">{appPath}</span> · </>}
          <span className="font-mono" title="WTA das Configurações">{karafStatus?.wtaUrl || DEFAULT_WTA_URL}</span> ·{' '}
          <span title={winthorStartActive ? 'As rotinas abrem pelo serviço local do WinThor (DataSnap), já autenticadas' : 'As rotinas abrem direto pelo executável'}>
            WinThor Start {winthorStartActive ? 'ativo' : 'desativado'}
          </span>
        </span>
      }
      actions={
        <>
          <button type="button" onClick={onOpenShortcuts} className={UI_BUTTON_CLASS} title="Programas do seu computador para abrir daqui">
            <AppWindow className="w-4 h-4 text-muted-foreground" /> Atalhos{shortcutsCount > 0 && ` (${shortcutsCount})`}
          </button>
          <button type="button" onClick={onOpenDelphiBuild} className={UI_BUTTON_CLASS} title="Compilar um projeto Delphi (.dproj) e, se quiser, publicar e abrir o executável">
            <Hammer className="w-4 h-4 text-muted-foreground" /> Build Delphi
          </button>
        </>
      }
    />
  );
};
