import React from 'react';
import { parameterKey } from '../../../utils/swagger/specRequest';
import type { SpecParameter } from '../../../utils/swagger/specTypes';

interface SpecParametersProps {
  parameters: SpecParameter[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
}

const FIELD_CLASS =
  'w-full rounded-md border border-input bg-background px-2 py-1 font-mono text-xs text-foreground placeholder:text-muted-foreground/60';

export const SpecParameters: React.FC<SpecParametersProps> = ({ parameters, values, onChange }) => {
  if (!parameters.length) return <p className="text-xs text-muted-foreground">Sem parâmetros.</p>;
  return (
    <ul className="rounded-md border border-border divide-y divide-border">
      {parameters.map((parameter) => {
        const key = parameterKey(parameter);
        const label = `Valor de ${parameter.name}`;
        return (
          <li key={key} className="grid gap-2 p-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-mono text-xs font-semibold text-foreground">{parameter.name}</span>
                {parameter.required && <span className="text-xs text-danger">obrigatório</span>}
                <span className="font-mono text-xs text-info">{parameter.type}</span>
                <span className="text-xs text-muted-foreground">({parameter.in})</span>
              </div>
              {parameter.description && <p className="text-xs text-muted-foreground">{parameter.description}</p>}
            </div>
            {parameter.options ? (
              <select aria-label={label} value={values[key] ?? ''} onChange={(e) => onChange(key, e.target.value)} className={FIELD_CLASS}>
                <option value="">não enviar</option>
                {parameter.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                aria-label={label}
                value={values[key] ?? ''}
                onChange={(e) => onChange(key, e.target.value)}
                placeholder={parameter.example ? `ex.: ${parameter.example}` : ''}
                spellCheck={false}
                className={FIELD_CLASS}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
};
