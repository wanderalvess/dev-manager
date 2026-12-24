import React from 'react';
import { AlertTriangle, RefreshCw, Terminal } from 'lucide-react';
import { KarafWtaStatusResult } from '../../../../shared/types';
import { getAppPage } from '../../utils/appPages';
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
          O WinThor Start usa o WTA para autenticar. Sem ele, a rotina abre com erro de autenticação.
        </span>
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          {onNavigateToEnv && (
            <button
              type="button"
              onClick={onNavigateToEnv}
              className="h-8 px-3 bg-card hover:bg-muted border border-border rounded-lg text-[13px] font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Onde se inicia o WTA"
            >
              <Terminal className="w-3 h-3" />
              <span>Abrir {getAppPage('env').label}</span>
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
