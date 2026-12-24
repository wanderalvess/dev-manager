import React from 'react';
import { AlertTriangle, Play, Settings } from 'lucide-react';
import { settingsPath } from '../../utils/settingsPath';

interface DeployKarafAlertsProps {
  karafValid: boolean | null;
  karafPath: string;
  showOfflineAlert: boolean;
  isStartingKaraf: boolean;
  onNavigateToSettings?: () => void;
  onStartKaraf: () => void;
}

export const DeployKarafAlerts: React.FC<DeployKarafAlertsProps> = ({
  karafValid,
  karafPath,
  showOfflineAlert,
  isStartingKaraf,
  onNavigateToSettings,
  onStartKaraf
}) => (
  <>
    {karafValid === false && (
      <div className="bg-danger/10 rounded-xl p-3.5 flex items-start space-x-2.5 text-[13px] text-foreground">
        <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
        <div className="flex-1">
          <span className="font-bold block">Karaf não encontrado na pasta configurada</span>
          <span className="text-2xs text-muted-foreground block mt-0.5">
            Falta o arquivo <code className="font-mono text-foreground">{karafPath}\bin\client.bat</code>. Só as etapas de Karaf são afetadas.
          </span>
          {onNavigateToSettings && (
            <button
              type="button"
              onClick={onNavigateToSettings}
              className="mt-2 px-2.5 py-1 bg-danger/20 hover:bg-danger/30 rounded-md text-2xs font-semibold text-danger flex items-center gap-1 transition-all"
            >
              <Settings className="w-3 h-3" />
              <span>Abrir {settingsPath('karaf')}</span>
            </button>
          )}
        </div>
      </div>
    )}

    {showOfflineAlert && (
      <div className="bg-warning/10 rounded-xl p-3.5 flex items-start space-x-2.5 text-[13px] text-foreground">
        <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
        <div className="flex-1">
          <span className="font-bold block">O Karaf está parado</span>
          <span className="text-2xs text-muted-foreground block mt-0.5">
            As etapas de Karaf deste perfil vão falhar enquanto ele não for iniciado.
          </span>
          <button
            type="button"
            onClick={onStartKaraf}
            disabled={isStartingKaraf}
            className="mt-2 px-2.5 py-1 bg-warning/20 hover:bg-warning/30 rounded-md text-2xs font-semibold text-warning flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
          >
            <Play className={`w-3 h-3 ${isStartingKaraf ? 'animate-spin' : ''}`} />
            <span>{isStartingKaraf ? 'Iniciando…' : 'Iniciar Karaf'}</span>
          </button>
        </div>
      </div>
    )}
  </>
);
