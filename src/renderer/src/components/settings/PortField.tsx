import React, { useEffect, useState } from 'react';
import { parsePort } from '../../utils/dirsTabParsers';
import { SETTINGS_INPUT_CLASS, SettingsField } from './SettingsCard';

interface PortFieldProps {
  inputId: string;
  label: string;
  value: number | undefined;
  defaultPort: number;
  onChange: (port: number) => void;
  hint?: React.ReactNode;
}

/**
 * Porta com padrão. O texto digitado fica no campo e só vira número quando é uma porta válida: apagar para digitar outra
 * não devolve o padrão no meio. Ao sair com o campo vazio ou inválido, volta a porta padrão.
 */
export const PortField: React.FC<PortFieldProps> = ({ inputId, label, value, defaultPort, onChange, hint }) => {
  const current = value || defaultPort;
  const [text, setText] = useState(String(current));
  // Descartar, preset ou releitura mudam o valor por fora do campo
  useEffect(() => setText(String(current)), [current]);

  const handleChange = (raw: string) => {
    setText(raw);
    const port = parsePort(raw);
    if (port !== null) onChange(port);
  };

  const handleBlur = () => {
    const port = parsePort(text) ?? defaultPort;
    setText(String(port));
    if (port !== current) onChange(port);
  };

  return (
    <SettingsField label={label} htmlFor={inputId} hint={hint}>
      <input
        id={inputId}
        inputMode="numeric"
        value={text}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        aria-invalid={parsePort(text) === null}
        className={SETTINGS_INPUT_CLASS}
        placeholder={String(defaultPort)}
      />
    </SettingsField>
  );
};
