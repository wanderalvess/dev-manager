import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppSettings, GitProjectInfo } from '../../../shared/types';
import { IntegrationCard } from '../components/integrations/IntegrationCard';
import { ApiMonitorPanel } from '../components/integrations/ApiMonitorPanel';
import { EmptyState, LoadState } from '../components/ui/LoadState';
import { PageHeader } from '../components/ui/PageHeader';
import {
  buildIntegrations,
  countIntegrationsByFilter,
  filterIntegrations,
  INTEGRATION_GROUP_TITLES,
  type IntegrationFilter,
  type IntegrationGroupId,
  type IntegrationLiveState,
  type IntegrationTarget
} from '../utils/integrationsStatus';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { requestSettingsTab } from '../utils/settingsDeepLink';
import type { SettingsTab } from '../components/settings/settingsSearchData';

interface IntegrationsPageProps {
  /** A tela está à mostra? O monitor de API pausa quando não está. */
  isActive: boolean;
  projects: GitProjectInfo[];
  settingsVersion?: number;
  onNavigate: (tab: string) => void;
  onNavigateToHelp: (search?: string) => void;
}

const FILTERS: { id: IntegrationFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'active', label: 'Ativas' },
  { id: 'attention', label: 'Com problema' },
  { id: 'unconfigured', label: 'Não configuradas' }
];

const GROUP_ORDER: IntegrationGroupId[] = ['ai', 'code', 'quality'];

const LOAD_ERROR = 'Não foi possível ler as configurações do Hub.';

/** Tudo o que o Hub conecta, num lugar só; cada cartão leva à configuração daquela integração. */
export const IntegrationsPage: React.FC<IntegrationsPageProps> = ({
  isActive,
  projects,
  settingsVersion,
  onNavigate,
  onNavigateToHelp
}) => {
  const [settings, setSettings] = useState<Partial<AppSettings> | null>(null);
  const [live, setLive] = useState<IntegrationLiveState>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [filter, setFilter] = useState<IntegrationFilter>('all');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const api = window.electronAPI;
    const settingsPromise = api?.getSettings ? api.getSettings() : Promise.reject(new Error('API indisponível'));
    // O receptor OTLP é o único estado que dá para conferir ao vivo sem gastar cota de API de terceiros.
    const apmPromise = api?.getApmReceiverStatus ? api.getApmReceiverStatus() : Promise.resolve(null);
    Promise.allSettled([settingsPromise, apmPromise]).then(([s, apm]) => {
      if (cancelled) return;
      if (s.status === 'fulfilled') {
        setSettings(s.value);
        setCheckedAt(Date.now());
      }
      setError(s.status === 'fulfilled' ? null : LOAD_ERROR);
      setLive({ apmReceiver: apm.status === 'fulfilled' ? apm.value : null });
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [settingsVersion, reloadKey]);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);
  usePageRefresh('integrations', refresh);

  const items = useMemo(() => buildIntegrations(settings, projects, live), [settings, projects, live]);
  const counts = useMemo(() => countIntegrationsByFilter(items), [items]);
  const visible = useMemo(() => filterIntegrations(items, filter), [items, filter]);

  // Some o filtro "Com problema" quando o problema é resolvido, para não ficar numa lista vazia.
  useEffect(() => {
    if (filter === 'attention' && counts.attention === 0) setFilter('all');
  }, [filter, counts.attention]);

  const open = (target: IntegrationTarget) => {
    if (target.kind === 'help') onNavigateToHelp(target.search);
    else if (target.kind === 'settings') {
      requestSettingsTab(target.tab as SettingsTab);
      onNavigate('settings');
    } else onNavigate(target.tab);
  };

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4">
      <PageHeader
        page="integrations"
        description={
          checkedAt
            ? `Conferido às ${new Date(checkedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
            : undefined
        }
      />

      <div className="flex-1 min-h-0 overflow-y-auto space-y-3">
        {/* Sem as configurações não há estado para mostrar: "Não configurado" em tudo seria mentira */}
        <LoadState loading={loading} error={error} onRetry={refresh} isEmpty={!settings}>
          <div role="group" aria-label="Filtrar integrações" className="flex flex-wrap items-center gap-2">
            {FILTERS.filter(({ id }) => id !== 'attention' || counts.attention > 0).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                className={`h-8 px-3 rounded-full text-sm transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  filter === id
                    ? 'bg-accent text-accent-foreground font-medium'
                    : id === 'attention'
                      ? 'text-danger hover:bg-danger/10'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                {label}
                <span className="tabular-nums opacity-70">{counts[id]}</span>
              </button>
            ))}
          </div>

          {visible.length === 0 && <EmptyState title="Nenhuma integração neste filtro" />}

          {GROUP_ORDER.map((groupId) => {
            const groupItems = visible.filter((i) => i.group === groupId);
            if (groupItems.length === 0) return null;
            const { title, subtitle } = INTEGRATION_GROUP_TITLES[groupId];
            return (
              <section key={groupId} className="space-y-3" aria-label={title}>
                <div className="flex items-baseline gap-3">
                  <h2 className="text-sm font-semibold text-foreground">{title}</h2>
                  <span className="text-xs text-muted-foreground">{subtitle}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {groupItems.map((item) => (
                    <IntegrationCard key={item.id} item={item} onOpen={open} />
                  ))}
                </div>
              </section>
            );
          })}
        </LoadState>

        <ApiMonitorPanel isActive={isActive} />
      </div>
    </div>
  );
};
