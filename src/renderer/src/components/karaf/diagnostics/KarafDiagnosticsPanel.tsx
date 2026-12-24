import React, { useCallback, useState } from 'react';
import { ChevronDown, ChevronUp, ListTree, Zap } from 'lucide-react';
import { KarafDiagQuickTab } from './KarafDiagQuickTab';
import { KarafDiagFeatureTab } from './KarafDiagFeatureTab';
import { confirmKarafCommand } from '../../../hooks/karafConsole/useKarafQuickCommands';

type DiagTab = 'quick' | 'feature';

const COLLAPSED_KEY = 'devManager.deploy.diagnosticsCollapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

interface KarafDiagnosticsPanelProps {
  isDeploying: boolean;
  isDiagRunning: string | null;
  onRunDiagnostic: (cmd: string, label: string) => void;
}

const tabClass = (active: boolean) =>
  `-mb-px py-1.5 border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer ${
    active
      ? 'border-primary text-foreground font-semibold'
      : 'border-transparent text-muted-foreground font-medium hover:text-foreground'
  }`;

/** Atalhos de comandos do Karaf; a saída vai para o console do rodapé. Ações sobre um bundle ficam em Bundles OSGi. */
export const KarafDiagnosticsPanel: React.FC<KarafDiagnosticsPanelProps> = ({
  isDeploying,
  isDiagRunning,
  onRunDiagnostic
}) => {
  const [diagTab, setDiagTab] = useState<DiagTab>('quick');
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [diagFeatureName, setDiagFeatureName] = useState('');
  const disabled = isDeploying || isDiagRunning !== null;

  // Botões prontos pedem confirmação nos comandos que apagam estado; o que o usuário digita no console roda direto.
  const guardedRun = useCallback(
    async (cmd: string, label: string) => {
      if (await confirmKarafCommand(cmd)) onRunDiagnostic(cmd, label);
    },
    [onRunDiagnostic]
  );

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
    } catch {
      /* sem storage: o painel só não lembra o estado */
    }
  };

  return (
    <div className="cockpit-panel rounded-xl p-3 space-y-3 border border-border/80 shadow-2xs">
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-expanded={!collapsed}
        className="w-full flex items-center justify-between gap-2 cursor-pointer group"
      >
        <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-warning" /> Diagnósticos rápidos
          {isDiagRunning !== null && <span className="text-2xs font-normal normal-case text-primary">executando…</span>}
        </span>
        <span className="flex items-center gap-1 text-2xs text-muted-foreground group-hover:text-foreground transition">
          {collapsed ? 'Expandir' : 'Recolher'}
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </span>
      </button>

      {!collapsed && (
        <>
          <div className="flex items-center gap-4 border-b border-border text-xs">
            <button type="button" aria-pressed={diagTab === 'quick'} onClick={() => setDiagTab('quick')} className={tabClass(diagTab === 'quick')}>
              <Zap className="w-3.5 h-3.5 text-warning" />
              <span>Comandos</span>
            </button>
            <button type="button" aria-pressed={diagTab === 'feature'} onClick={() => setDiagTab('feature')} className={tabClass(diagTab === 'feature')}>
              <ListTree className="w-3.5 h-3.5 text-primary" />
              <span>Por feature</span>
            </button>
          </div>

          {diagTab === 'quick' ? (
            <KarafDiagQuickTab disabled={disabled} onRun={guardedRun} />
          ) : (
            <KarafDiagFeatureTab
              disabled={disabled}
              onRun={guardedRun}
              featureName={diagFeatureName}
              onFeatureNameChange={setDiagFeatureName}
            />
          )}
        </>
      )}
    </div>
  );
};
