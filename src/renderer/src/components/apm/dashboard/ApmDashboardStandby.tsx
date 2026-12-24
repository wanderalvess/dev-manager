import React from 'react';
import { Activity, Check, Copy, PlugZap } from 'lucide-react';
import type { ApmReceiverStatus } from '../../../../../shared/types';
import type { buildApmSetupSnippets } from '../../../utils/apmUiUtils';
import { IconButton } from '../../ui/IconButton';
import { EmptyState, UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';

interface ApmDashboardStandbyProps {
  receiver: ApmReceiverStatus;
  setupSnippets: ReturnType<typeof buildApmSetupSnippets>;
  instrumentationEnabled: boolean;
  isSavingInstrumentation: boolean;
  onEnableInstrumentation: () => void;
  copyToClipboard: (text: string, key: string) => void;
  copyFeedback: string | null;
  /** Abre "Como conectar", onde a porta do receptor pode ser trocada. */
  onOpenSetup: () => void;
}

/** APM sem nenhum trace: porta fechada (trocar) ou aberta e esperando (ligar o agente). */
export const ApmDashboardStandby: React.FC<ApmDashboardStandbyProps> = ({
  receiver,
  setupSnippets,
  instrumentationEnabled,
  isSavingInstrumentation,
  onEnableInstrumentation,
  copyToClipboard,
  copyFeedback,
  onOpenSetup
}) => {
  if (!receiver.listening) {
    return (
      <EmptyState
        icon={PlugZap}
        title={`Não foi possível abrir a porta ${receiver.port}`}
        description={
          <>
            {receiver.error || 'Motivo não informado'}. Se outro programa já usa a porta (OTel Collector, Jaeger, SigNoz),
            feche-o ou escolha outra.
          </>
        }
        action={
          <button type="button" onClick={onOpenSetup} className={UI_PRIMARY_BUTTON_CLASS}>
            Trocar porta
          </button>
        }
        className="flex-1"
      />
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center">
      <EmptyState
        icon={Activity}
        title="Nenhum trace recebido ainda"
        description={
          instrumentationEnabled
            ? 'O agente está ligado. Inicie o Karaf pelo Hub e use o sistema: as chamadas aparecem aqui.'
            : 'Ligue o agente e reinicie o Karaf pelo Hub: as chamadas e o SQL de cada uma passam a aparecer aqui.'
        }
        action={
          <>
            <button type="button" onClick={onOpenSetup} className={UI_BUTTON_CLASS}>
              Como conectar
            </button>
            {!instrumentationEnabled && (
              <button
                type="button"
                onClick={onEnableInstrumentation}
                disabled={isSavingInstrumentation}
                className={UI_PRIMARY_BUTTON_CLASS}
              >
                Ligar o agente do Karaf
              </button>
            )}
          </>
        }
      />
      <details className="w-full max-w-xl px-6 pb-6 text-xs text-muted-foreground">
        <summary className="cursor-pointer text-center hover:text-foreground">Testar sem o Karaf</summary>
        <p className="mt-3 mb-2">Rode no PowerShell. Um trace de teste deve aparecer em segundos.</p>
        <div className="flex items-start gap-2 p-3 rounded-lg bg-muted">
          <pre className="flex-1 min-w-0 max-h-32 overflow-auto whitespace-pre-wrap break-all font-mono text-2xs text-foreground">
            {setupSnippets.powershellCopy}
          </pre>
          <IconButton
            size="sm"
            label="Copiar comando"
            icon={copyFeedback === 'ps-cmd' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            onClick={() => copyToClipboard(setupSnippets.powershellCopy, 'ps-cmd')}
          />
        </div>
      </details>
    </div>
  );
};
