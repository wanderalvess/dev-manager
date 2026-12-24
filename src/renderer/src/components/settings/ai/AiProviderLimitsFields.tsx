import React, { useState } from 'react';
import type { LlmProviderConfig } from '../../../../../shared/types';
import { AI_USAGE_LOCAL_NOTE, parseOptionalNumber } from '../../../utils/aiUsageViewUtils';
import { SETTINGS_INPUT_CLASS, SettingsField } from '../SettingsCard';

interface AiProviderLimitsFieldsProps {
  provider: Partial<LlmProviderConfig>;
  onChange: (provider: Partial<LlmProviderConfig>) => void;
}

type LimitKey = 'dailyTokenLimit' | 'monthlyTokenLimit' | 'priceInPerMillion' | 'priceOutPerMillion';

const FIELDS: ReadonlyArray<{ key: LimitKey; label: string; placeholder: string; integer: boolean }> = [
  { key: 'dailyTokenLimit', label: 'Tokens por dia', placeholder: 'Sem teto', integer: true },
  { key: 'monthlyTokenLimit', label: 'Tokens por mês', placeholder: 'Sem teto', integer: true },
  { key: 'priceInPerMillion', label: 'Preço por milhão, entrada', placeholder: 'Para estimar o custo', integer: false },
  { key: 'priceOutPerMillion', label: 'Preço por milhão, saída', placeholder: 'Para estimar o custo', integer: false }
];

/** Guarda o texto digitado e só converte para número a cada tecla; vazio limpa o campo. */
const NumberField: React.FC<{
  id: string;
  value: number | undefined;
  placeholder: string;
  integer: boolean;
  onCommit: (value: number | undefined) => void;
}> = ({ id, value, placeholder, integer, onCommit }) => {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  return (
    <input
      id={id}
      inputMode="decimal"
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onCommit(parseOptionalNumber(e.target.value, integer));
      }}
      className={SETTINGS_INPUT_CLASS}
    />
  );
};

/** Teto de tokens por dia/mês e preço opcional por milhão de tokens (digitado pelo usuário; o Hub não traz tabela de preços). */
export const AiProviderLimitsFields: React.FC<AiProviderLimitsFieldsProps> = ({ provider, onChange }) => (
  <fieldset className="border-t border-border pt-4">
    <legend className="sr-only">Teto de uso</legend>
    <p className="text-[13px] font-semibold text-foreground" aria-hidden="true">
      Teto de uso
    </p>
    <p className="mt-0.5 mb-3 max-w-3xl text-xs leading-relaxed text-muted-foreground">
      O Hub avisa aos 80% e bloqueia as chamadas a este motor ao chegar no teto. {AI_USAGE_LOCAL_NOTE}
    </p>
    <div className="grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-4 gap-x-5 gap-y-4">
      {FIELDS.map((f) => (
        <SettingsField key={f.key} label={f.label} htmlFor={`ai-limit-${f.key}`}>
          <NumberField
            id={`ai-limit-${f.key}`}
            value={provider[f.key]}
            placeholder={f.placeholder}
            integer={f.integer}
            onCommit={(value) => onChange({ ...provider, [f.key]: value })}
          />
        </SettingsField>
      ))}
    </div>
  </fieldset>
);
