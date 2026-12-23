import React from 'react';
import { FileBarChart, Monitor } from 'lucide-react';
import { QualityPageShell } from '../components/quality/page/QualityPageShell';
import { PickView } from '../components/testcomplete/pick/PickView';
import { ResultView } from '../components/testcomplete/result/ResultView';
import { useTestCompleteLogs } from '../hooks/testcomplete/useTestCompleteLogs';

/** No navegador o apiBridge marca a janela; no Electron o preload é o de verdade. */
const isWebBridge = () => !!(window as unknown as { __HUB_WEB_BRIDGE__?: boolean }).__HUB_WEB_BRIDGE__;

/** TestComplete: analisa um log da automação ou compara vários. */
export const TestCompletePage: React.FC = () => {
  const logs = useTestCompleteLogs();
  const content = isWebBridge() ? (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm text-foreground">
      <Monitor className="w-5 h-5 text-muted-foreground shrink-0" />
      <p>Esta tela funciona só no aplicativo instalado: os logs ficam na sua máquina, e o Hub aberto no navegador não tem acesso a eles.</p>
    </div>
  ) : logs.result ? (
    <ResultView {...logs.result} onBack={logs.closeResult} />
  ) : (
    <PickView logs={logs} />
  );
  return (
    <QualityPageShell
      icon={FileBarChart}
      title="TestComplete"
      description="Analisa e compara os logs .mht do TestComplete: o que falhou, por quê e o que mudou entre as execuções."
    >
      <div className="flex-1 overflow-y-auto px-4 py-3 md:px-5 md:py-4">{content}</div>
    </QualityPageShell>
  );
};
