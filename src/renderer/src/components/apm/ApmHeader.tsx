import React from 'react';
import { Pause, Play, Terminal, Trash2 } from 'lucide-react';
import type { ObservabilityOverview } from '../../../../shared/types';
import { IconButton } from '../ui/IconButton';
import { UI_BUTTON_CLASS } from '../ui/LoadState';
import { PageHeader } from '../ui/PageHeader';
import { UnderlineTabs, type UnderlineTab } from '../ui/UnderlineTabs';
import type { ApmViewMode } from './apmTypes';

export interface ApmHeaderProps {
  overview: ObservabilityOverview | null;
  receiverPort: number;
  totalTraces: number;
  viewMode: ApmViewMode;
  onViewModeChange: (mode: ApmViewMode) => void;
  selectedService: string;
  onServiceChange: (service: string) => void;
  serviceOptions: string[];
  isUpdating: boolean;
  onToggleUpdating: () => void;
  onClear: () => void;
  onOpenSetup: () => void;
}

const VIEWS: readonly UnderlineTab<ApmViewMode>[] = [
  { id: 'dashboard', label: 'Visão geral' },
  { id: 'traces', label: 'Traces' }
];

const ReceiverStatus: React.FC<{ overview: ObservabilityOverview | null; port: number }> = ({ overview, port }) => {
  const receiver = overview?.receiverStatus;
  const [label, tone] = !receiver
    ? ['Verificando…', 'bg-muted text-muted-foreground']
    : receiver.listening
    ? [`Recebendo na porta ${port}`, 'bg-success/10 text-success']
    : [`Porta ${port} indisponível`, 'bg-danger/10 text-danger'];
  return (
    <span
      role="status"
      title={receiver?.error}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-2xs font-semibold whitespace-nowrap ${tone}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
};

export const ApmHeader: React.FC<ApmHeaderProps> = ({
  overview,
  receiverPort,
  totalTraces,
  viewMode,
  onViewModeChange,
  selectedService,
  onServiceChange,
  serviceOptions,
  isUpdating,
  onToggleUpdating,
  onClear,
  onOpenSetup
}) => (
  <PageHeader
    page="apm"
    status={<ReceiverStatus overview={overview} port={receiverPort} />}
    tabs={<UnderlineTabs tabs={VIEWS} active={viewMode} onChange={onViewModeChange} ariaLabel="Visão do APM" />}
    actions={
      <>
        {serviceOptions.length > 0 && (
          <select
            aria-label="Serviço"
            value={selectedService}
            onChange={(event) => onServiceChange(event.target.value)}
            className="h-9 max-w-56 px-2 bg-card border border-border rounded-lg text-sm text-foreground cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">Todos os serviços</option>
            {serviceOptions.map((service) => (
              <option key={service} value={service}>
                {service}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={onToggleUpdating}
          title={isUpdating ? 'Congela a tela; a coleta continua em segundo plano' : 'Volta a mostrar o que chega'}
          className={UI_BUTTON_CLASS}
        >
          {isUpdating ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
          {isUpdating ? 'Pausar atualização' : 'Retomar'}
        </button>
        <IconButton
          label="Apagar os traces guardados"
          tone="danger"
          icon={<Trash2 className="w-4 h-4" />}
          disabled={totalTraces === 0}
          onClick={onClear}
        />
        <button type="button" onClick={onOpenSetup} className={UI_BUTTON_CLASS}>
          <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
          Como conectar
        </button>
      </>
    }
  />
);
