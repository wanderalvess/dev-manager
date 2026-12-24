import React from 'react';
import { FolderOpen } from 'lucide-react';
import { SETTINGS_BUTTON_CLASS, SETTINGS_INPUT_CLASS, SettingsField } from './SettingsCard';

interface SettingsPathFieldProps {
  inputId: string;
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  onBrowse: () => void;
  placeholder?: string;
  hint?: React.ReactNode;
}

/** Caminho de pasta ou arquivo: digitar ou "Procurar". */
export const SettingsPathField: React.FC<SettingsPathFieldProps> = ({ inputId, label, value, onChange, onBrowse, placeholder, hint }) => (
  <SettingsField label={label} htmlFor={inputId} hint={hint}>
    <div className="flex items-center gap-2">
      <input
        id={inputId}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className={SETTINGS_INPUT_CLASS}
        placeholder={placeholder}
      />
      <button type="button" onClick={onBrowse} aria-label={`Procurar: ${label}`} className={`${SETTINGS_BUTTON_CLASS} shrink-0`}>
        <FolderOpen className="w-3.5 h-3.5" /> Procurar
      </button>
    </div>
  </SettingsField>
);
