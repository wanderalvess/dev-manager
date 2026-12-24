import React from 'react';
import { FolderOpen } from 'lucide-react';
import { SETTINGS_BUTTON_CLASS, SETTINGS_INPUT_CLASS, SettingsField } from './SettingsCard';

interface SettingsPathFieldProps {
  inputId: string;
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  /** Sem ele (uso pelo navegador, sem seletor de pastas) o caminho só é digitado. */
  onBrowse?: () => void;
  placeholder?: string;
  hint?: React.ReactNode;
  /** Se o caminho existe no disco (`PathStatusBadge`). */
  status?: React.ReactNode;
  optional?: boolean;
  /** Id do bloco, para a busca rolar até o campo. */
  id?: string;
  tourId?: string;
  className?: string;
}

/** Caminho de pasta ou arquivo: digitar ou "Procurar". */
export const SettingsPathField: React.FC<SettingsPathFieldProps> = ({
  inputId,
  label,
  value,
  onChange,
  onBrowse,
  placeholder,
  hint,
  status,
  optional,
  id,
  tourId,
  className
}) => (
  <SettingsField id={id} label={label} htmlFor={inputId} hint={hint} badge={status} optional={optional} className={className}>
    <div className="flex items-center gap-2">
      <input
        id={inputId}
        data-tour={tourId}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className={`${SETTINGS_INPUT_CLASS} min-w-0`}
        placeholder={placeholder}
        spellCheck={false}
      />
      {onBrowse && (
        <button type="button" onClick={onBrowse} aria-label={`Procurar: ${label}`} className={SETTINGS_BUTTON_CLASS}>
          <FolderOpen className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" /> Procurar
        </button>
      )}
    </div>
  </SettingsField>
);
