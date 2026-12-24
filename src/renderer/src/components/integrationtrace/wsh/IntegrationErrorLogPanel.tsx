import React from 'react';
import { RefreshCw, Copy } from 'lucide-react';
import { useErrorLog, ERROR_LOG_PERIODS } from '../../../hooks/integration/useErrorLog';
import { formatTraceTime } from '../../../utils/integrationTraceView';
import { UI_BUTTON_CLASS } from '../../ui/LoadState';

const LIST_LIMIT = 100;
const GROUP_LIMIT = 5;

interface IntegrationErrorLogPanelProps {
  settingsVersion?: number;
}

/** Erros da integração para analisar: o que o WSH recusou e os lotes que pararam no rastreio, mais frequentes primeiro. */
export const IntegrationErrorLogPanel: React.FC<IntegrationErrorLogPanelProps> = ({ settingsVersion }) => {
  const log = useErrorLog(settingsVersion);
  const shown = log.entries.slice(0, LIST_LIMIT);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Período dos erros"
          value={log.hours}
          onChange={(event) => log.setHours(Number(event.target.value))}
          className="h-9 bg-card border border-border rounded-lg px-2 text-sm text-foreground"
        >
          {ERROR_LOG_PERIODS.map((period) => (
            <option key={period.hours} value={period.hours}>
              {period.label}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => void log.reload()} disabled={log.loading} className={UI_BUTTON_CLASS}>
          <RefreshCw className={`w-3.5 h-3.5 ${log.loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Atualizar
        </button>
        <button type="button" onClick={() => void log.copyReport()} disabled={log.entries.length === 0} className={UI_BUTTON_CLASS}>
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          Copiar para análise
        </button>
        {log.entries.length > 0 && (
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {log.entries.length} {log.entries.length === 1 ? 'erro' : 'erros'}
          </span>
        )}
      </div>

      {log.notice && (
        <p role="alert" className="text-xs text-danger">
          {log.entries.length > 0 ? 'A lista pode estar incompleta. ' : 'Não foi possível ler os erros. '}
          {log.notice}
        </p>
      )}

      {log.groups.length > 0 && (
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-foreground">Motivos que mais se repetem</h2>
          <ul className="space-y-1">
            {log.groups.slice(0, GROUP_LIMIT).map((group) => (
              <li key={group.message} className="rounded-md border border-border px-3 py-2 text-xs">
                <span className="font-mono text-danger">{group.count}x</span>{' '}
                <span className="text-foreground break-words">{group.message}</span>
                <span className="block text-2xs text-muted-foreground">
                  {group.flow} · último em {formatTraceTime(group.lastAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {log.entries.length === 0 && !log.notice && (
        <p role="status" className="text-xs text-muted-foreground">
          {log.loading ? 'Lendo os erros…' : 'Nenhum erro de integração no período.'}
        </p>
      )}

      {shown.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border">
          {shown.map((entry) => (
            <li key={entry.id} className="px-3 py-2 text-xs">
              <span className="font-mono text-muted-foreground">{formatTraceTime(entry.at)}</span>{' '}
              <span className={entry.source === 'wsh' ? 'text-danger' : 'text-warning'}>{entry.source === 'wsh' ? 'WSH' : 'Rastreio'}</span>{' '}
              <span className="text-foreground">{entry.flow}</span>
              {entry.batch && <span className="font-mono text-muted-foreground"> · lote {entry.batch}</span>}
              <span className="block text-muted-foreground break-words">{entry.message}</span>
            </li>
          ))}
        </ul>
      )}

      {log.entries.length > LIST_LIMIT && (
        <p className="text-2xs text-muted-foreground">Mostrando os {LIST_LIMIT} mais recentes. A cópia traz todos.</p>
      )}
    </div>
  );
};
