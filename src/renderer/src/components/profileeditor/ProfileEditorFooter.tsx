import React from 'react';
import { Save } from 'lucide-react';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../ui/LoadState';

interface ProfileEditorFooterProps {
  isSaving: boolean;
  onClose: () => void;
  onSave: () => void;
}

export const ProfileEditorFooter: React.FC<ProfileEditorFooterProps> = ({ isSaving, onClose, onSave }) => (
  <div className="px-6 py-3 border-t border-border bg-muted/20 flex items-center justify-end gap-2">
    <button type="button" onClick={onClose} className={UI_BUTTON_CLASS}>
      Cancelar
    </button>
    <button type="button" onClick={onSave} disabled={isSaving} className={UI_PRIMARY_BUTTON_CLASS}>
      <Save className="w-3.5 h-3.5" />
      {isSaving ? 'Salvando…' : 'Salvar perfil'}
    </button>
  </div>
);
