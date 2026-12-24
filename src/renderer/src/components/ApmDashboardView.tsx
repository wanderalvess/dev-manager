import React from 'react';
import { SearchX } from 'lucide-react';
import { ObservabilityOverview } from '../../../shared/types';
import { useApmDashboard } from '../hooks/apm/useApmDashboard';
import { ApmDashboardMetricCards } from './apm/dashboard/ApmDashboardMetricCards';
import { ApmDashboardTimeChart } from './apm/dashboard/ApmDashboardTimeChart';
import { ApmDashboardEndpointsPanel } from './apm/dashboard/ApmDashboardEndpointsPanel';
import { ApmDashboardSlowQueriesPanel } from './apm/dashboard/ApmDashboardSlowQueriesPanel';
import { EmptyState, UI_BUTTON_CLASS } from './ui/LoadState';

interface ApmDashboardViewProps {
  overview: ObservabilityOverview;
  onShowAllServices: () => void;
  onFilterByEndpoint: (route: string) => void;
  onSelectTrace: (traceId: string) => void;
  onOpenInDatabase?: (statement: string) => void;
}

export const ApmDashboardView: React.FC<ApmDashboardViewProps> = ({
  overview,
  onShowAllServices,
  onFilterByEndpoint,
  onSelectTrace,
  onOpenInDatabase
}) => {
  const dashboard = useApmDashboard(overview);

  if (overview.totalTraces === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="Nenhum trace deste serviço em memória"
        action={
          <button type="button" onClick={onShowAllServices} className={UI_BUTTON_CLASS}>
            Ver todos os serviços
          </button>
        }
        className="flex-1"
      />
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-y-auto gap-3 select-text">
      <ApmDashboardMetricCards
        overview={overview}
        timeSeries={dashboard.timeSeries}
        maxBucketRequests={dashboard.maxBucketRequests}
        rpm={dashboard.rpm}
      />

      <ApmDashboardTimeChart
        timeSeries={dashboard.timeSeries}
        maxBucketRequests={dashboard.maxBucketRequests}
        latencyLinePoints={dashboard.latencyLinePoints}
        hoveredBucketIdx={dashboard.hoveredBucketIdx}
        onHoverBucket={dashboard.setHoveredBucketIdx}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        <ApmDashboardEndpointsPanel
          endpoints={dashboard.displayedEndpoints}
          sortMode={dashboard.endpointSortMode}
          onSortModeChange={dashboard.setEndpointSortMode}
          onFilterByEndpoint={onFilterByEndpoint}
        />
        <ApmDashboardSlowQueriesPanel
          slowQueries={dashboard.slowQueries}
          onSelectTrace={onSelectTrace}
          onOpenInDatabase={onOpenInDatabase}
        />
      </div>
    </div>
  );
};
