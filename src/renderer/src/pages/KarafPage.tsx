import React, { useState } from 'react';
import { Play, RefreshCw, Square, Terminal } from 'lucide-react';
import { GitProjectInfo } from '../../../shared/types';
import { PageHeader } from '../components/ui/PageHeader';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../components/ui/LoadState';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { usePageTour } from '../components/onboarding/usePageTour';
import { KARAF_TOUR_STEPS, KARAF_TOUR_STORAGE_KEY } from '../components/onboarding/pageTours/karafTour';
import { KarafDiagnosticsPanel } from '../components/karaf/diagnostics/KarafDiagnosticsPanel';
import { KarafToolCards, type KarafTool } from '../components/karaf/page/KarafToolCards';
import { KarafBundleManagerModal } from '../components/KarafBundleManagerModal';
import { KarafFeaturesModal } from '../components/karaf/modals/KarafFeaturesModal';
import { KarafJvmMemoryModal } from '../components/KarafJvmMemoryModal';
import { requestRoutinesArea } from '../utils/routinesDeepLink';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useKarafStatus } from '../hooks/deploy/useKarafStatus';
import { useKarafDiagnostics } from '../hooks/deploy/useKarafDiagnostics';
import { useKarafConsole } from '../hooks/karafConsole/KarafConsoleContext';

interface KarafPageProps {
  projects: GitProjectInfo[];
}

const STATUS_STYLE: Record<'online' | 'offline' | 'checking', { label: string; className: string }> = {
  online: { label: 'Online', className: 'bg-success/10 text-success' },
  offline: { label: 'Offline', className: 'bg-danger/10 text-danger' },
  checking: { label: 'Verificando…', className: 'bg-muted text-muted-foreground' }
};

/** Gestão e diagnóstico do Apache Karaf: bundles, features, memória da JVM e diagnósticos rápidos. */
export const KarafPage: React.FC<KarafPageProps> = ({ projects }) => {
  const tour = usePageTour(KARAF_TOUR_STORAGE_KEY);
  const karaf = useKarafStatus();
  usePageRefresh('karaf', karaf.checkKaraf);
  const diagnostics = useKarafDiagnostics(false);
  const { isOpen: isConsoleOpen, setOpen: setConsoleOpen } = useKarafConsole();
  const [openTool, setOpenTool] = useState<KarafTool | null>(null);

  const statusKey = karaf.isKarafOnline === null ? 'checking' : karaf.isKarafOnline ? 'online' : 'offline';
  const status = STATUS_STYLE[statusKey];
  const closeTool = () => setOpenTool(null);

  return (
    <div className="h-full w-full flex flex-col gap-3 px-4 py-3 md:px-5 md:py-4 overflow-y-auto">
      <PageHeader
        page="karaf"
        status={
          <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${status.className}`}>{status.label}</span>
        }
        onOpenTour={tour.open}
        actions={
          <>
            {diagnostics.isDiagRunning !== null && (
              <button
                type="button"
                onClick={() => void diagnostics.abortDiagnostic()}
                className="h-9 px-3 rounded-lg bg-danger/10 hover:bg-danger/20 text-danger text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Square className="w-3 h-3" />
                Interromper diagnóstico
              </button>
            )}
            {!isConsoleOpen && (
              <button
                type="button"
                onClick={() => setConsoleOpen(true)}
                className={UI_BUTTON_CLASS}
                title="Abrir o console do Karaf no rodapé (Ctrl+`)"
              >
                <Terminal className="w-4 h-4 text-muted-foreground" />
                Console
              </button>
            )}
            {karaf.isKarafOnline === false && (
              <button
                type="button"
                onClick={() => void karaf.handleStartEmbeddedKaraf()}
                disabled={karaf.isStartingKaraf}
                className={UI_PRIMARY_BUTTON_CLASS}
              >
                {karaf.isStartingKaraf ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                {karaf.isStartingKaraf ? 'Iniciando…' : 'Iniciar Karaf'}
              </button>
            )}
          </>
        }
      />

      <KarafToolCards onOpen={(tool) => (tool === 'catalog801' ? requestRoutinesArea('services') : setOpenTool(tool))} />

      <KarafDiagnosticsPanel
        isDeploying={false}
        isDiagRunning={diagnostics.isDiagRunning}
        onRunDiagnostic={(cmd, label) => void diagnostics.runDiagnostic(cmd, label)}
      />

      <KarafBundleManagerModal isOpen={openTool === 'bundles'} onClose={closeTool} projects={projects} />
      <KarafFeaturesModal isOpen={openTool === 'features'} onClose={closeTool} />
      <KarafJvmMemoryModal isOpen={openTool === 'jvm'} onClose={closeTool} />

      <OnboardingTour
        steps={KARAF_TOUR_STEPS}
        isOpen={tour.isOpen}
        onClose={tour.close}
        storageKey={KARAF_TOUR_STORAGE_KEY}
      />
    </div>
  );
};
