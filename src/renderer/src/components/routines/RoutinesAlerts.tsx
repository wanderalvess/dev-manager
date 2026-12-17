import React from 'react';
import { AlertTriangle, RefreshCw, Settings, Terminal } from 'lucide-react';
import { KarafWtaStatusResult } from '../../../../shared/types';
import { DEFAULT_WTA_URL } from '../../utils/routinesPageUtils';

interface KarafWarningBannerProps {
  karafStatus: KarafWtaStatusResult | null;
  isCheckingKaraf: boolean;
  onNavigateToEnv?: () => void;
  onCheckKaraf: () => void;
}

// Alerta preventivo: WTA não está respondendo (o WinThor Start precisa dele só para gerar o token da sessão)
export const KarafWarningBanner: React.FC<KarafWarningBannerProps> = ({
  karafStatus,
  isCheckingKaraf,
  onNavigateToEnv,
  onCheckKaraf
}) => (
  <div className="shrink-0 bg-warning/10 rounded-xl p-3.5 flex items-start justify-between space-x-2.5 text-[13px] text-foreground">
    <div className="flex items-start space-x-2.5 flex-1">
      <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
      <div className="flex-1">
        <span className="font-semibold block">WTA não está respondendo</span>
        <span className="text-[13px] text-muted-foreground block mt-0.5 leading-relaxed">
          O WinThor Start está ativado e precisa do WTA ({karafStatus?.wtaUrl || DEFAULT_WTA_URL}) iniciado e respondendo só para gerar o token da sessão do usuário. Se você abrir uma rotina agora, ela dará erro de autenticação.
        </span>
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          {onNavigateToEnv && (
            <button
              type="button"
              onClick={onNavigateToEnv}
              className="h-8 px-3 bg-card hover:bg-muted border border-border rounded-lg text-[13px] font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Abrir o Gestor de Ambiente para iniciar o WTA e ver logs"
            >
              <Terminal className="w-3 h-3" />
              <span>Ir para Ambiente Dev (Alt+1)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCheckKaraf}
            disabled={isCheckingKaraf}
            className="h-8 px-3 bg-card hover:bg-muted border border-border rounded-lg text-[13px] font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title={`Verificar novamente se o WTA já está respondendo em ${karafStatus?.wtaUrl || DEFAULT_WTA_URL}`}
          >
            <RefreshCw className={`w-3 h-3 ${isCheckingKaraf ? 'animate-spin' : ''}`} />
            <span>Verificar status</span>
          </button>
        </div>
      </div>
    </div>
  </div>
);

interface AppPathWarningProps {
  onNavigateToSettings?: () => void;
}

// Alerta de diretório não configurado
export const AppPathWarning: React.FC<AppPathWarningProps> = ({ onNavigateToSettings }) => (
  <div className="shrink-0 bg-warning/10 rounded-xl p-3.5 flex items-start space-x-2.5 text-[13px] text-foreground">
    <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
    <div className="flex-1">
      <span className="font-semibold block">Diretório de rotinas WinThor não configurado</span>
      <span className="text-[13px] text-muted-foreground block mt-0.5">
        Defina a pasta onde os executáveis das rotinas estão localizados (ex: P:\ ou C:\Totvs\Winthor\Rotinas) para catalogá-los automaticamente.
      </span>
      {onNavigateToSettings && (
        <button
          type="button"
          onClick={onNavigateToSettings}
          className="mt-2 h-8 px-3 bg-card hover:bg-muted border border-border rounded-lg text-[13px] font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Settings className="w-3 h-3" />
          <span>Configurar diretório</span>
        </button>
      )}
    </div>
  </div>
);
