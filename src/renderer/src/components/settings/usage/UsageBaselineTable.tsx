import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { UsageImpactRow } from '../../../../../shared/types';
import { usageModuleLabel } from '../../../../../shared/usageActions';
import {
  formatBaselineDate,
  formatSavedTime,
  needsConfirmation,
  parseMinutesInput
} from '../../../utils/usageImpactViewUtils';
import { SETTINGS_INPUT_CLASS } from '../SettingsCard';

interface UsageBaselineTableProps {
  rows: UsageImpactRow[];
  onChange: (key: string, minutes: number) => void;
  onReset: (key: string) => void;
}

/** Campo de minutos: aceita digitar `12,5` sem o valor "pular" a cada tecla; só confirma o que é válido. */
const MinutesInput: React.FC<{ label: string; minutes: number; onCommit: (minutes: number) => void }> = ({
  label,
  minutes,
  onCommit
}) => {
  const [text, setText] = useState(String(minutes));
  useEffect(() => setText(String(minutes)), [minutes]);

  return (
    <div className="ml-auto w-20">
      <input
        inputMode="decimal"
        aria-label={label}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const parsed = parseMinutesInput(e.target.value);
          if (parsed !== null) onCommit(parsed);
        }}
        onBlur={() => setText(String(minutes))}
        className={`${SETTINGS_INPUT_CLASS} text-right`}
      />
    </div>
  );
};

const TH = 'py-2 pr-4 font-medium';
const TD = 'py-2 pr-4';

/** Uma linha por automação com equivalente manual: tempo que você levava à mão, origem e economia. */
export const UsageBaselineTable: React.FC<UsageBaselineTableProps> = ({ rows, onChange, onReset }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-[13px]">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th className={TH}>Automação</th>
          <th className={`${TH} text-right`}>Usos</th>
          <th className={`${TH} text-right`}>Minutos à mão</th>
          <th className={TH}>Origem</th>
          <th className={`${TH} text-right`}>Economia</th>
          <th className="w-9" aria-label="Restaurar padrão" />
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.key}>
            <td className={TD}>
              <div className="text-foreground">{row.label}</div>
              <div className="text-xs text-muted-foreground">{usageModuleLabel(row.module)}</div>
            </td>
            <td className={`${TD} text-right tabular-nums text-muted-foreground`}>{row.okRuns}</td>
            <td className={TD}>
              <MinutesInput label={`Minutos que você levava à mão: ${row.label}`} minutes={row.baselineMinutes} onCommit={(m) => onChange(row.key, m)} />
            </td>
            <td className={`${TD} text-xs`}>
              {row.source === 'user' ? (
                <span className="text-foreground">Informado{row.setAt ? ` em ${formatBaselineDate(row.setAt)}` : ''}</span>
              ) : needsConfirmation(row) ? (
                <span className="text-warning" title="Você já usou esta automação. Informe quanto tempo levava à mão para confirmar a economia.">
                  Padrão: confirme
                </span>
              ) : (
                <span className="text-muted-foreground">Padrão</span>
              )}
            </td>
            <td className={`${TD} text-right tabular-nums text-foreground`}>{formatSavedTime(row.savedMs)}</td>
            <td>
              {row.source === 'user' && (
                <button
                  type="button"
                  onClick={() => onReset(row.key)}
                  className="h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  title="Restaurar o tempo padrão"
                  aria-label={`Restaurar o tempo padrão: ${row.label}`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
