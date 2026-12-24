import React from 'react';
import type { DatabaseConnectionConfig } from '../../../../shared/types';
import {
  DEFAULT_QUERY_TIMEOUT_SECONDS,
  MAX_QUERY_TIMEOUT_SECONDS,
  MIN_QUERY_TIMEOUT_SECONDS,
  describeSeconds
} from '../../../../shared/dbQueryTimeout';

interface ConnectionTimeoutFieldProps {
  value: number | undefined;
  onChange: (value: DatabaseConnectionConfig['queryTimeoutSeconds']) => void;
}

/** Limite das consultas que as telas fazem sozinhas. A aba do editor não usa este limite. */
export const ConnectionTimeoutField: React.FC<ConnectionTimeoutFieldProps> = ({ value, onChange }) => (
  <div>
    <label htmlFor="connection-query-timeout" className="block font-medium text-foreground mb-1">
      Tempo limite das consultas (segundos)
    </label>
    <input
      id="connection-query-timeout"
      type="number"
      min={MIN_QUERY_TIMEOUT_SECONDS}
      max={MAX_QUERY_TIMEOUT_SECONDS}
      step={1}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
      placeholder={String(DEFAULT_QUERY_TIMEOUT_SECONDS)}
      aria-describedby="connection-query-timeout-help"
      className="w-full bg-background border border-border/70 rounded-md p-2 text-foreground focus:outline-hidden focus:border-primary font-mono"
    />
    <p id="connection-query-timeout-help" className="text-2xs text-muted-foreground mt-1">
      {value && value >= 120 && value % 60 === 0 ? `São ${describeSeconds(value)}. ` : ''}
      Vale para o que o Hub consulta sozinho, como a lista de tabelas e o assistente. Vai de {MIN_QUERY_TIMEOUT_SECONDS} a{' '}
      {MAX_QUERY_TIMEOUT_SECONDS} (30 minutos). A aba do editor não tem limite: lá você para no Cancelar.
    </p>
  </div>
);
