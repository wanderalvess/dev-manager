import { useMemo, useState } from 'react';
import type { ObservabilityOverview, SlowQueryMetricsSummary, ApmTimeSeriesBucket } from '../../../../shared/types';
import {
  buildLatencyLinePoints,
  computeRpm,
  getMaxBucketLatency,
  getMaxBucketRequests,
  sortEndpoints,
  type EndpointSortMode
} from '../../utils/apmDashboardUtils';

const EMPTY_SERIES: ApmTimeSeriesBucket[] = [];
const EMPTY_QUERIES: SlowQueryMetricsSummary[] = [];

/** Estado e derivações da visão geral do APM (ordenação, hover do gráfico e agregações). */
export function useApmDashboard(overview: ObservabilityOverview) {
  const [hoveredBucketIdx, setHoveredBucketIdx] = useState<number | null>(null);
  const [endpointSortMode, setEndpointSortMode] = useState<EndpointSortMode>('volume');

  const timeSeries = overview.timeSeries || EMPTY_SERIES;
  const slowQueries = overview.slowQueries || EMPTY_QUERIES;

  const displayedEndpoints = useMemo(
    () => sortEndpoints(overview.topEndpoints || [], endpointSortMode),
    [overview, endpointSortMode]
  );

  const maxBucketRequests = useMemo(() => getMaxBucketRequests(timeSeries), [timeSeries]);
  const maxBucketLatency = useMemo(() => getMaxBucketLatency(timeSeries), [timeSeries]);
  const rpm = useMemo(() => computeRpm(timeSeries), [timeSeries]);
  const latencyLinePoints = useMemo(
    () => buildLatencyLinePoints(timeSeries, maxBucketLatency),
    [timeSeries, maxBucketLatency]
  );

  return {
    hoveredBucketIdx,
    setHoveredBucketIdx,
    endpointSortMode,
    setEndpointSortMode,
    timeSeries,
    slowQueries,
    displayedEndpoints,
    maxBucketRequests,
    rpm,
    latencyLinePoints
  };
}
