import React, { useState } from 'react';
import type { CronPreset } from '../../../utils/backupModalUtils';

const CUSTOM = 'custom';
const FIELD =
  'bg-background border border-input rounded-[10px] px-3 py-2.5 text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring text-sm';

interface BackupFrequencyFieldProps {
  value: string;
  onChange: (cron: string) => void;
  presets: CronPreset[];
  /** Opção sem agendamento. */
  emptyLabel: string;
  ariaLabel: string;
}

/** Frequência pronta em português; a expressão cron só aparece em "Personalizado" (ou quando a salva não é uma das prontas). */
export const BackupFrequencyField: React.FC<BackupFrequencyFieldProps> = ({ value, onChange, presets, emptyLabel, ariaLabel }) => {
  const [customChosen, setCustomChosen] = useState(false);
  const isCustom = customChosen || (Boolean(value) && !presets.some((p) => p.cron === value));

  return (
    <div className="flex-1 min-w-0 flex flex-col sm:flex-row gap-2">
      <select
        value={isCustom ? CUSTOM : value}
        onChange={(e) => {
          setCustomChosen(e.target.value === CUSTOM);
          if (e.target.value !== CUSTOM) onChange(e.target.value);
        }}
        aria-label={ariaLabel}
        className={`flex-1 min-w-0 ${FIELD}`}
      >
        <option value="">{emptyLabel}</option>
        {presets.map((p) => (
          <option key={p.cron} value={p.cron}>
            {p.label}
          </option>
        ))}
        <option value={CUSTOM}>Personalizado</option>
      </select>
      {isCustom && (
        <input
          type="text"
          value={value}
          onChange={(e) => {
            // Digitar uma expressão igual à de uma opção pronta não pode fechar o campo no meio da edição.
            setCustomChosen(true);
            onChange(e.target.value);
          }}
          aria-label={`${ariaLabel}: expressão cron`}
          title="Expressão cron: minuto, hora, dia do mês, mês e dia da semana"
          placeholder="0 2 * * *"
          className={`w-full sm:w-44 font-mono ${FIELD}`}
        />
      )}
    </div>
  );
};
