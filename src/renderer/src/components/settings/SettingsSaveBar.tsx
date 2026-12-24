import React from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { SETTINGS_GHOST_BUTTON_CLASS, SETTINGS_PRIMARY_BUTTON_CLASS } from './SettingsCard';

interface SettingsSaveBarProps {
  changedCount: number;
  isSaving: boolean;
  savedSuccess: boolean;
  onDiscard: () => void;
  onSave: () => void;
}

/**
 * Barra fixa no pé da seção: só aparece com alteração pendente (ou logo após salvar). É o único lugar onde se salva;
 * o que grava direto no disco leva a etiqueta "aplica na hora" na própria seção.
 */
export const SettingsSaveBar: React.FC<SettingsSaveBarProps> = ({ changedCount, isSaving, savedSuccess, onDiscard, onSave }) => {
  if (changedCount === 0 && !isSaving && !savedSuccess) return null;

  if (savedSuccess && changedCount === 0) {
    return (
      <div role="status" className="sticky bottom-3 z-20 flex items-center gap-2 rounded-xl border border-success/30 bg-card px-4 py-3 text-[13px] font-semibold text-success shadow-lg">
        <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Alterações salvas.
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Alterações pendentes"
      className="sticky bottom-3 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-card py-2.5 pl-4 pr-2.5 shadow-lg"
    >
      <span className="flex-1 min-w-48 text-[13px] text-foreground">
        <strong className="font-semibold">{changedCount === 1 ? '1 alteração não salva' : `${changedCount} alterações não salvas`}</strong>
        <span className="text-muted-foreground"> em todas as seções</span>
      </span>
      <button type="button" onClick={onDiscard} disabled={isSaving} className={SETTINGS_GHOST_BUTTON_CLASS}>
        Descartar
      </button>
      <button type="button" onClick={onSave} disabled={isSaving} aria-busy={isSaving} className={SETTINGS_PRIMARY_BUTTON_CLASS}>
        <Save className="w-3.5 h-3.5" aria-hidden="true" />
        {isSaving ? 'Salvando…' : 'Salvar alterações'}
      </button>
    </div>
  );
};
