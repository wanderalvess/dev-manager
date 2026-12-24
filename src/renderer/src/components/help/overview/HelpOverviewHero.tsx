import React from 'react';
import { ArrowRight, ShieldCheck, ShieldAlert } from 'lucide-react';
import { SystemAppInfo } from '../../../../../shared/types';
import { UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';

interface HelpOverviewHeroProps {
  appInfo: SystemAppInfo | null;
  webPort: number;
  sshPort: number;
  debugPort: number;
  needsSetup: boolean;
  onNavigate?: (tab: string) => void;
}

/** Uma linha com a situação deste PC e, quando falta configurar, o próximo passo. A busca fica no cabeçalho da Ajuda. */
export const HelpOverviewHero: React.FC<HelpOverviewHeroProps> = ({ appInfo, webPort, sshPort, debugPort, needsSetup, onNavigate }) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
    {appInfo && (
      <span className={`inline-flex items-center gap-1 font-medium ${appInfo.isAdmin ? 'text-success' : 'text-warning'}`}>
        {appInfo.isAdmin ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
        {appInfo.isAdmin ? 'Aberto como administrador' : 'Aberto sem administrador'}
      </span>
    )}
    <span>
      Portal web <strong className="font-mono text-foreground">:{webPort}</strong>
    </span>
    <span>
      SSH do Karaf <strong className="font-mono text-foreground">:{sshPort}</strong>
    </span>
    <span>
      Debug da JVM <strong className="font-mono text-foreground">:{debugPort}</strong>
    </span>
    {needsSetup && onNavigate && (
      <button type="button" onClick={() => onNavigate('settings')} className={`${UI_PRIMARY_BUTTON_CLASS} ml-auto`}>
        Terminar a configuração <ArrowRight className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);
