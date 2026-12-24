import React from 'react';
import { SETTINGS_BUTTON_CLASS, SettingsCard } from '../SettingsCard';

interface OverviewTransferCardProps {
  fileInputRef: React.RefObject<HTMLInputElement>;
  onExport: (sanitizePasswords: boolean) => void;
  onImportFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

/** Exportar para o time, guardar um backup completo ou trazer de um arquivo: três escolhas à vista, sem menu escondido. */
export const OverviewTransferCard: React.FC<OverviewTransferCardProps> = ({ fileInputRef, onExport, onImportFileChange }) => {
  const options = [
    { title: 'Para o time', detail: 'Sem senhas, tokens e chaves.', label: 'Exportar sem senhas', action: () => onExport(true) },
    { title: 'Backup deste PC', detail: 'Com todas as senhas: guarde em lugar seguro.', label: 'Exportar completo', action: () => onExport(false) },
    { title: 'Trazer de um arquivo', detail: 'Substitui o que está aqui e grava na hora.', label: 'Importar .json', action: () => fileInputRef.current?.click() }
  ];
  return (
    <SettingsCard tourId="settings-transfer" title="Levar para outro lugar">
      <input type="file" ref={fileInputRef} accept=".json,application/json" onChange={onImportFileChange} className="hidden" />
      <ul className="divide-y divide-border border-t border-border">
        {options.map((option) => (
          <li key={option.title} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 last:pb-0">
            <div className="min-w-0 flex-1 basis-40">
              <p className="text-[13px] font-semibold text-foreground">{option.title}</p>
              <p className="text-xs text-muted-foreground">{option.detail}</p>
            </div>
            <button type="button" onClick={option.action} className={SETTINGS_BUTTON_CLASS}>
              {option.label}
            </button>
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
};
