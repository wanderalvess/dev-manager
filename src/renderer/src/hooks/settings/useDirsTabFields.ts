import React from 'react';
import { AppSettings } from '../../../../shared/types';

interface UseDirsTabFieldsParams {
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  validateSinglePath: (field: keyof AppSettings, value: string) => Promise<void>;
}

/** Atualizadores de campos usados pelas abas de Configurações. */
export function useDirsTabFields({ setSettings, validateSinglePath }: UseDirsTabFieldsParams) {
  const setField = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  // Campos de caminho revalidam a cada digitação para atualizar o badge de status.
  const setPathField = (field: keyof AppSettings, value: string) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
    void validateSinglePath(field, value);
  };

  return { setField, setPathField };
}
