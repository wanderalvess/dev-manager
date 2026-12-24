import React, { useState } from 'react';
import { CheckCircle2, Database, SearchX } from 'lucide-react';
import { useWshMonitor } from '../../../hooks/integration/useWshMonitor';
import { EmptyState, LoadState, UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import { IntegrationErrorLogPanel } from './IntegrationErrorLogPanel';
import { WshMonitorFilters } from './WshMonitorFilters';
import { WshItemList } from './WshItemList';
import { WshItemDetail } from './WshItemDetail';

interface WshMonitorViewProps {
  settingsVersion?: number;
  onOpenSettings: () => void;
}

const CARD_CLASS = 'bg-card border border-border rounded-xl';

/** Aba "Monitor do WSH": filtros no topo, itens encontrados à esquerda e o item aberto à direita. */
export const WshMonitorView: React.FC<WshMonitorViewProps> = ({ settingsVersion, onOpenSettings }) => {
  const monitor = useWshMonitor(settingsVersion);
  const { filters, searched } = monitor;
  const [showErrorLog, setShowErrorLog] = useState(false);

  if (monitor.missingConnection) {
    return (
      <EmptyState
        icon={Database}
        title="Falta escolher o Oracle do WSH"
        description="É o banco onde o WSH grava cada integração. O Hub só lê, e não precisa da senha do PDVSync."
        action={
          <button type="button" onClick={onOpenSettings} className={UI_PRIMARY_BUTTON_CLASS}>
            Escolher conexão
          </button>
        }
        className={`${CARD_CLASS} h-full`}
      />
    );
  }

  if (monitor.routesError) {
    return (
      <LoadState
        error={monitor.routesError}
        errorTitle="Não foi possível ler os fluxos do WSH"
        loading={monitor.loadingRoutes}
        onRetry={() => void monitor.reloadRoutes()}
        className={`${CARD_CLASS} h-full`}
      />
    );
  }

  const onlyErrors = searched?.status === 'error';

  return (
    <div className="flex flex-col gap-3 lg:h-full">
      <WshMonitorFilters
        routes={monitor.routes}
        routeId={filters.routeId}
        text={filters.text}
        status={filters.status}
        lookbackHours={filters.lookbackHours}
        loading={monitor.loading}
        error={monitor.error}
        resultCount={showErrorLog ? undefined : monitor.items?.length}
        limit={monitor.limit}
        errorLogOpen={showErrorLog}
        onRouteChange={filters.setRouteId}
        onTextChange={filters.setText}
        onStatusChange={filters.setStatus}
        onLookbackChange={filters.setLookbackHours}
        onSearch={() => {
          setShowErrorLog(false);
          void monitor.search();
        }}
        onToggleErrorLog={() => setShowErrorLog((open) => !open)}
      />

      {showErrorLog ? (
        <section aria-label="Erros mais frequentes" className={`${CARD_CLASS} p-4 lg:flex-1 lg:min-h-0 lg:overflow-y-auto`}>
          <IntegrationErrorLogPanel settingsVersion={settingsVersion} />
        </section>
      ) : monitor.items === null ? (
        <EmptyState
          icon={Database}
          title="O que o WSH gravou"
          description="Escolha o fluxo e o dado e clique em Buscar. O Hub mostra o status, a resposta do PDVSync e onde o item parou. Pré-venda, crédito e estoque não passam pelo WSH: veja em Online do PDV."
          className={`${CARD_CLASS} lg:flex-1`}
        />
      ) : monitor.items.length === 0 ? (
        <EmptyState
          icon={onlyErrors ? CheckCircle2 : SearchX}
          title={
            onlyErrors
              ? searched?.text
                ? 'Nenhum erro no período para esse dado'
                : 'Nenhum erro no período'
              : 'Nada encontrado no período'
          }
          description={onlyErrors ? undefined : 'Aumente o período ou confira o fluxo e o dado.'}
          action={
            onlyErrors && (
              <button type="button" onClick={monitor.searchAllStatuses} disabled={monitor.loading} className={UI_BUTTON_CLASS}>
                Ver todos os status
              </button>
            )
          }
          className={`${CARD_CLASS} lg:flex-1`}
        />
      ) : (
        // Em tela larga a lista e o detalhe ocupam o resto da altura e rolam cada um no seu quadro
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(18rem,25rem)_minmax(0,1fr)] gap-3 lg:flex-1 lg:min-h-0">
          <WshItemList items={monitor.items} selectedId={monitor.selected?.id} onSelect={monitor.select} />
          <div className="min-w-0 lg:min-h-0">
            {monitor.selected && <WshItemDetail item={monitor.selected} onCopy={() => void monitor.copySelected()} />}
          </div>
        </div>
      )}
    </div>
  );
};
