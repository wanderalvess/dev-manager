import React, { useState } from 'react';
import { Settings } from 'lucide-react';
import { BatchTraceView } from '../components/integrationtrace/BatchTraceView';
import { ReadinessView } from '../components/integrationtrace/ReadinessView';
import { WshMonitorView } from '../components/integrationtrace/wsh/WshMonitorView';
import { OnlineProcessesView } from '../components/integrationtrace/online/OnlineProcessesView';
import { UI_BUTTON_CLASS } from '../components/ui/LoadState';
import { PageHeader } from '../components/ui/PageHeader';
import { UnderlineTabs, type UnderlineTab } from '../components/ui/UnderlineTabs';

type IntegrationTraceTab = 'wsh' | 'online' | 'readiness' | 'batch';

const TABS: readonly UnderlineTab<IntegrationTraceTab>[] = [
  { id: 'wsh', label: 'Monitor do WSH' },
  { id: 'online', label: 'Online do PDV' },
  { id: 'readiness', label: 'Pré-voo' },
  { id: 'batch', label: 'Rastrear lote' }
];

interface IntegrationTracePageProps {
  onNavigateToSettings: () => void;
  settingsVersion?: number;
}

/**
 * Rastreio de Integração ponta a ponta (decisão 0003): WinThor → WSH → CH → PDV.
 * Pré-voo das camadas e rastreio parcial de um lote por SQL, logs e APM.
 */
export const IntegrationTracePage: React.FC<IntegrationTracePageProps> = ({ onNavigateToSettings, settingsVersion }) => {
  // O monitor do WSH abre primeiro: é por ele que se descobre por que um dado não chegou ao PDV
  const [tab, setTab] = useState<IntegrationTraceTab>('wsh');

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
      <PageHeader
        page="integration-trace"
        tabs={<UnderlineTabs tabs={TABS} active={tab} onChange={setTab} ariaLabel="Partes do rastreio" />}
        actions={
          <button type="button" onClick={onNavigateToSettings} className={UI_BUTTON_CLASS}>
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            Configurar
          </button>
        }
      />

      {/* As abas ficam montadas: o resultado de cada uma sobrevive à troca de aba */}
      <div className="flex-1 min-h-0">
        {/* O monitor não rola a página em tela larga: lista e detalhe rolam cada um no seu quadro */}
        <div hidden={tab !== 'wsh'} className="h-full overflow-y-auto lg:overflow-hidden">
          <WshMonitorView settingsVersion={settingsVersion} onOpenSettings={onNavigateToSettings} />
        </div>
        <div hidden={tab !== 'online'} className="h-full overflow-y-auto pr-1 -mr-1">
          <OnlineProcessesView />
        </div>
        <div hidden={tab !== 'readiness'} className="h-full overflow-y-auto pr-1 -mr-1">
          <ReadinessView onOpenSettings={onNavigateToSettings} />
        </div>
        <div hidden={tab !== 'batch'} className="h-full overflow-y-auto pr-1 -mr-1">
          <BatchTraceView settingsVersion={settingsVersion} onOpenSettings={onNavigateToSettings} />
        </div>
      </div>
    </div>
  );
};
