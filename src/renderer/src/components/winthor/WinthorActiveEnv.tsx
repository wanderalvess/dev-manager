import React from 'react';
import { RefreshCw } from 'lucide-react';
import { activeEnvStatusText } from '../../../../shared/infrActiveEnv';
import type { ActiveEnvironmentState } from '../../hooks/containers/useActiveEnvironment';
import { friendlyEnvListError } from '../../utils/winthorGuide';
import type { LocalWinthorState } from '../../hooks/containers/useLocalWinthor';
import { LOCAL_ENV_VALUE } from '../../utils/localWinthorTopology';

/**
 * Seletor do ambiente: o instalado no Windows (Local) ou um dos de container (oracle-, wta-, wsh-<nome>). Escolher um
 * de container aponta Subir WinThor, os cartões, a URL do WTA, a Rotina 801 e o SSH do Karaf para ele; o texto embaixo
 * diz o que mudou. Escolher Local só troca o que a tela mostra, sem mexer nas Configurações.
 */
export const WinthorActiveEnv: React.FC<{ env: ActiveEnvironmentState; local: LocalWinthorState }> = ({ env, local }) => {
  const { list, loading, message, active } = env;
  const envs = list?.environments ?? [];
  const isLocal = local.selected;

  const onChange = (value: string) => {
    if (value === LOCAL_ENV_VALUE) local.setSelected(true);
    else {
      local.setSelected(false);
      // Voltar de Local para o mesmo ambiente de container não precisa reaplicar as Configurações
      if (value !== (list?.active ?? '')) void env.apply(value);
    }
  };

  return (
    <div className="flex flex-col gap-1 min-w-0" data-tour="winthor-active-env">
      <label className="flex items-center gap-2 text-xs font-semibold text-foreground">
        <span className="shrink-0">Ambiente</span>
        <select
          value={isLocal ? LOCAL_ENV_VALUE : (list?.active ?? '')}
          onChange={(e) => onChange(e.target.value)}
          disabled={loading && !isLocal}
          aria-label="Ambiente"
          title="Qual ambiente a tela mostra: o instalado no Windows (Local) ou um de container. Os de container também apontam Subir WinThor, WTA, Rotina 801 e SSH do Karaf para ele"
          className="h-9 max-w-[16rem] px-2.5 rounded-lg border border-border bg-card text-xs font-mono text-foreground cursor-pointer disabled:opacity-60"
        >
          <option value={LOCAL_ENV_VALUE}>Local (Windows)</option>
          <optgroup label="Containers (Docker)">
            <option value="">Detectar pelos nomes</option>
            {envs.map((e) => (
              <option key={e.name} value={e.name}>
                {e.name} · {activeEnvStatusText(e.status)}
              </option>
            ))}
          </optgroup>
        </select>
        {!isLocal && list?.stale && active && (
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
      {!isLocal && list && !list.success && <span className="text-2xs text-danger break-words max-w-[24rem]" title={list.error}>{friendlyEnvListError(list.error)}</span>}
      {!isLocal && message && (
        <span role="status" className="text-2xs text-muted-foreground max-w-[28rem] break-words" title={message}>
          {message}
        </span>
      )}
    </div>
  );
};
