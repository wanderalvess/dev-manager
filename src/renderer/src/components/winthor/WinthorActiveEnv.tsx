import React from 'react';
import { RefreshCw } from 'lucide-react';
import { activeEnvStatusText } from '../../../../shared/infrActiveEnv';
import type { ActiveEnvironmentState } from '../../hooks/containers/useActiveEnvironment';
import { friendlyEnvListError } from '../../utils/winthorGuide';

/**
 * Seletor da versão no Ambiente Docker (oracle-, wta-, wsh-<nome>). Escolher uma aponta Subir WinThor, os cartões, a
 * URL do WTA, a Rotina 801 e o SSH do Karaf para ela.
 */
export const WinthorActiveEnv: React.FC<{ env: ActiveEnvironmentState }> = ({ env }) => {
  const { list, loading, active } = env;
  return (
    <label className="flex items-center gap-2 text-xs font-semibold text-foreground" data-tour="winthor-active-env">
      <span className="shrink-0">Versão</span>
      <select
        value={list?.active ?? ''}
        onChange={(e) => void env.apply(e.target.value)}
        disabled={loading}
        aria-label="Versão do ambiente Docker"
        title="Com mais de uma versão criada, qual delas o Hub usa: Subir WinThor, a URL do WTA, a Rotina 801 e o SSH do Karaf passam a apontar para ela"
        className="h-9 max-w-[16rem] px-2.5 rounded-lg border border-border bg-card text-xs font-mono text-foreground cursor-pointer disabled:opacity-60"
      >
        <option value="">Detectar pelos nomes</option>
        {(list?.environments ?? []).map((e) => (
          <option key={e.name} value={e.name}>
            {e.name} · {activeEnvStatusText(e.status)}
          </option>
        ))}
      </select>
      {list?.stale && active && (
        <button
          type="button"
          onClick={() => void env.apply(active.name)}
          className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg border border-warning/60 text-warning text-xs font-semibold hover:bg-warning/10 cursor-pointer"
          title="A URL do WTA nas Configurações não é a deste ambiente (a porta mudou?). Aponta de novo."
        >
          <RefreshCw className="w-3.5 h-3.5" /> Atualizar portas
        </button>
      )}
    </label>
  );
};

/** O que a escolha da versão mudou nas Configurações, ou por que a lista não veio. */
export const WinthorActiveEnvMessage: React.FC<{ env: ActiveEnvironmentState }> = ({ env: { list, message } }) => (
  <>
    {list && !list.success && <p className="text-xs text-danger break-words" title={list.error}>{friendlyEnvListError(list.error)}</p>}
    {message && <p role="status" className="text-xs text-muted-foreground break-words">{message}</p>}
  </>
);
