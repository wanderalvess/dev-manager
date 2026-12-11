import React from 'react';
import { Braces } from 'lucide-react';
import { HttpEnvironment } from '../../../../shared/types';

interface HttpEnvironmentBarProps {
  environments: HttpEnvironment[];
  selectedEnvId: string;
  onSelectEnv: (id: string) => void;
  onOpenVariables: () => void;
}

/** Ambiente em uso e atalho para as variáveis, no canto superior direito (onde o Postman também os coloca). */
export const HttpEnvironmentBar: React.FC<HttpEnvironmentBarProps> = ({
  environments,
  selectedEnvId,
  onSelectEnv,
  onOpenVariables
}) => {
  const currentEnv = environments.find((e) => e.id === selectedEnvId) || environments[0];
  const activeCount = currentEnv?.variables.filter((v) => v.enabled && v.key.trim()).length ?? 0;

  return (
    <div className="flex items-center gap-2 shrink-0">
      <label htmlFor="http-env-select" className="text-xs font-medium text-muted-foreground">
        Ambiente
      </label>
      <select
        id="http-env-select"
        value={currentEnv?.id ?? ''}
        onChange={(e) => onSelectEnv(e.target.value)}
        className="h-9 w-56 px-2.5 bg-background border border-input rounded-lg text-[13px] font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring truncate"
      >
        {environments.map((e) => (
          <option key={e.id} value={e.id}>
            {e.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onOpenVariables}
        className="flex items-center gap-1.5 px-3 h-9 bg-card hover:bg-muted border border-border rounded-lg text-[13px] font-medium text-foreground transition-colors"
        title="Ver e editar as variáveis deste ambiente (host, port, LOGIN, TOKEN...)"
      >
        <Braces className="w-3.5 h-3.5 text-primary" />
        <span>Variáveis</span>
        <span className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground text-[11px] font-mono">{activeCount}</span>
      </button>
    </div>
  );
};
