import React from 'react';
import { FileCog, Trash2 } from 'lucide-react';
import { LogWatchStatus } from '../../../../shared/types';
import { UI_BUTTON_CLASS } from '../ui/LoadState';
import { PageHeader } from '../ui/PageHeader';

interface LogsHeaderProps {
  hasSources: boolean;
  status: LogWatchStatus | null;
  isPaused: boolean;
  onOpenManage: () => void;
  onOpenTour: () => void;
  onRequestClearFile: () => void;
}

const LogStatusBadge: React.FC<{ status: LogWatchStatus; isPaused: boolean }> = ({ status, isPaused }) => {
  const [label, tone] = !status.exists
    ? ['Arquivo não encontrado', 'bg-danger/10 text-danger']
    : status.error
    ? ['Falha ao ler o arquivo', 'bg-danger/10 text-danger']
    : isPaused
    ? ['Pausado', 'bg-warning/10 text-warning']
    : ['Ao vivo', 'bg-success/10 text-success'];
  return (
    <span
      role="status"
      data-tour="status-conexao-live"
      title={status.error}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-2xs font-semibold whitespace-nowrap ${tone}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
};

export const LogsHeader: React.FC<LogsHeaderProps> = ({
  hasSources,
  status,
  isPaused,
  onOpenManage,
  onOpenTour,
  onRequestClearFile
}) => (
  <PageHeader
    page="logs"
    status={hasSources && status && <LogStatusBadge status={status} isPaused={isPaused} />}
    onOpenTour={hasSources ? onOpenTour : undefined}
    actions={
      hasSources && (
        <>
          <button
            type="button"
            onClick={onRequestClearFile}
            disabled={!status?.exists}
            title={status?.exists ? 'Apaga o conteúdo do arquivo no disco' : 'O arquivo ainda não existe'}
            className={`${UI_BUTTON_CLASS} text-danger!`}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Zerar arquivo
          </button>
          <button type="button" data-tour="gerenciar-fontes" onClick={onOpenManage} className={UI_BUTTON_CLASS}>
            <FileCog className="w-3.5 h-3.5" aria-hidden="true" />
            Gerenciar arquivos
          </button>
        </>
      )
    }
  />
);
