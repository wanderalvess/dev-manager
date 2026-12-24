import React from 'react';
import { settingsPath } from '../../utils/settingsPath';

/** Onde a rotina vai ser instalada, ou o que falta para poder instalar. */
export const CcwDestination: React.FC<{ appPath: string; onNavigateToSettings?: () => void }> = ({ appPath, onNavigateToSettings }) =>
  appPath ? (
    <span className="min-w-0 break-all text-2xs text-muted-foreground font-mono">Destino: {appPath}</span>
  ) : (
    <span className="min-w-0 text-xs text-warning">
      Falta a pasta das rotinas.{' '}
      {onNavigateToSettings ? (
        <button type="button" onClick={onNavigateToSettings} className="underline cursor-pointer">Configurar a pasta</button>
      ) : (
        `Informe em ${settingsPath('routines')}.`
      )}
    </span>
  );
