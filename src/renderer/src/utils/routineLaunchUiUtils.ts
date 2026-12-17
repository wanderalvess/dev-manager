import { KarafWtaStatusResult } from '../../../shared/types';

export interface KarafWtaBadgeInfo {
  label: string;
  colorClass: string;
  tooltip: string;
  isOffline: boolean;
}

export function getKarafWtaBadgeInfo(
  karafStatus: KarafWtaStatusResult | null,
  isChecking: boolean,
  winthorStartActive: boolean
): KarafWtaBadgeInfo {
  if (isChecking && !karafStatus) {
    return {
      label: 'WTA: Checando...',
      colorClass: 'bg-muted text-muted-foreground animate-pulse',
      tooltip: 'Verificando se o WTA está respondendo...',
      isOffline: false
    };
  }

  const isOnline = Boolean(karafStatus?.online);
  const wtaUrl = karafStatus?.wtaUrl || 'http://localhost:8889';

  if (isOnline) {
    return {
      label: 'WTA: Online',
      colorClass: 'bg-success/10 text-success',
      tooltip: `WTA respondendo em ${wtaUrl}. Já consegue gerar o token da sessão para o WinThor Start.`,
      isOffline: false
    };
  }

  return {
    label: 'WTA: Parado',
    colorClass: winthorStartActive
      ? 'bg-danger/10 text-danger'
      : 'bg-muted text-muted-foreground',
    tooltip: `O WTA não está respondendo em ${wtaUrl}. O WinThor Start só precisa do WTA iniciado e respondendo para gerar o token da sessão do usuário.`,
    isOffline: true
  };
}

export function shouldShowKarafWarningBanner(
  karafStatus: KarafWtaStatusResult | null,
  winthorStartActive: boolean
): boolean {
  if (!winthorStartActive) return false;
  if (!karafStatus) return false;
  return !karafStatus.online;
}

export function formatLaunchFeedbackDisplay(feedback: {
  id: string;
  success: boolean;
  message: string;
  karafOffline?: boolean;
  authFailed?: boolean;
}): { title: string; message: string; isKarafOffline: boolean } {
  if (feedback.karafOffline) {
    return {
      title: `WTA não está respondendo (${feedback.id})`,
      message:
        feedback.message ||
        'O WTA não está respondendo. O WinThor Start precisa dele iniciado e respondendo para gerar o token da sessão da rotina.',
      isKarafOffline: true
    };
  }

  if (feedback.authFailed) {
    return {
      title: `Falha de autenticação no WinThor Anywhere (${feedback.id})`,
      message:
        feedback.message ||
        'O WTA está respondendo, mas as credenciais foram recusadas. Verifique login e senha nas Configurações.',
      isKarafOffline: false
    };
  }

  return {
    title: `Falha ao abrir rotina (${feedback.id})`,
    message: feedback.message || 'Não foi possível iniciar a rotina.',
    isKarafOffline: false
  };
}
