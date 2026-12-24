import React, { useEffect } from 'react';
import { DatabaseZap } from 'lucide-react';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { BACKUPS_TOUR_STEPS, BACKUPS_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/backupsTour';
import { BackupPanel } from '../components/database/BackupPanel';
import { useDatabaseConnections } from '../hooks/database/useDatabaseConnections';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState, UI_PRIMARY_BUTTON_CLASS } from '../components/ui/LoadState';
import { getAppPage } from '../utils/appPages';
import { getDefaultDbPort } from '../utils/backupModalUtils';
import { takePendingBackupConnection } from '../utils/backupsHandoff';

interface BackupsPageProps {
  isActive: boolean;
  settingsVersion?: number;
  onNavigateToDatabase: () => void;
}

// Identidade estável: o hook de conexões usa estes setters nas dependências do carregamento (ver DatabasePage).
const NOOP = (): void => undefined;

/** Backup, restauração, agendamento, arquivos, histórico e webhooks dos bancos cadastrados. */
export const BackupsPage: React.FC<BackupsPageProps> = ({ isActive, settingsVersion, onNavigateToDatabase }) => {
  const tour = usePageTour(BACKUPS_TOUR_STORAGE_KEY);
  const conn = useDatabaseConnections({ settingsVersion, setSql: NOOP, setCustomSnippets: NOOP });
  const { connections, setActiveConnectionId, activeConnection: active } = conn;
  const databaseLabel = getAppPage('database').label;

  // Vindo do Studio SQL: abre já na conexão que estava ativa lá.
  // Espera as conexões carregarem: na primeira visita a página monta antes delas, e ler o pedido
  // nessa hora o consumia sem ter em que conexão aplicá-lo.
  useEffect(() => {
    if (!isActive || connections.length === 0) return;
    const pending = takePendingBackupConnection();
    if (pending && connections.some((c) => c.id === pending)) setActiveConnectionId(pending);
  }, [isActive, connections, setActiveConnectionId]);

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4 overflow-y-auto">
      <PageHeader
        page="db-backups"
        description={active && `${active.user}@${active.host}:${active.port || getDefaultDbPort(active.type)}/${active.database}`}
        onOpenTour={tour.open}
        actions={
          connections.length > 0 && (
            <select
              data-tour="backups-connection"
              value={active?.id ?? ''}
              onChange={(e) => setActiveConnectionId(e.target.value)}
              aria-label="Conexão do backup"
              className="h-9 bg-card border border-input rounded-lg px-3 text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring max-w-[320px]"
            >
              {connections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type})
                </option>
              ))}
            </select>
          )
        }
      />

      {conn.settings && connections.length === 0 ? (
        <EmptyState
          icon={DatabaseZap}
          title="Cadastre uma conexão de banco primeiro"
          description={`As conexões Oracle, PostgreSQL e MySQL ficam em ${databaseLabel}.`}
          action={
            <button type="button" onClick={onNavigateToDatabase} className={UI_PRIMARY_BUTTON_CLASS}>
              Ir para {databaseLabel}
            </button>
          }
        />
      ) : (
        <BackupPanel
          isActive={isActive}
          activeConnection={conn.activeConnection}
          connections={connections}
          settings={conn.settings}
          onSettingsUpdate={(updater) => conn.setSettings(updater)}
        />
      )}

      <OnboardingTour
        steps={BACKUPS_TOUR_STEPS}
        isOpen={tour.isOpen}
        onClose={tour.close}
        storageKey={BACKUPS_TOUR_STORAGE_KEY}
      />
    </div>
  );
};
