import React, { useState } from 'react';
import type { ChangeEvent, RefObject } from 'react';
import { ChevronDown, Copy, Download, Plus, Trash2, Upload } from 'lucide-react';
import type { AutomationProfile } from '../../../../shared/types';
import { EscapeToClose } from '../ui/EscapeToClose';
import { UI_BUTTON_CLASS } from '../ui/LoadState';

interface ProfileMenuProps {
  profiles: AutomationProfile[];
  activeProfile: AutomationProfile | null;
  importFileInputRef: RefObject<HTMLInputElement>;
  disabled: boolean;
  onNew: () => void;
  onDuplicate: () => void;
  onExport: () => void;
  onDelete: (id: string) => void;
  onImportFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
}

const ITEM_BASE =
  'w-full px-2.5 py-2 rounded-lg text-[13px] font-medium flex items-center gap-2 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const ITEM = `${ITEM_BASE} text-foreground hover:bg-muted`;

/** O que se faz com o perfil em si (criar, copiar, levar para outra máquina, excluir), fora do caminho de subir e parar. */
export const ProfileMenu: React.FC<ProfileMenuProps> = ({
  profiles,
  activeProfile,
  importFileInputRef,
  disabled,
  onNew,
  onDuplicate,
  onExport,
  onDelete,
  onImportFileChange
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const pick = (action: () => void) => () => {
    setIsOpen(false);
    action();
  };

  return (
    <div className="relative" data-tour="profile-toolbar">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        disabled={disabled}
        aria-expanded={isOpen}
        className={UI_BUTTON_CLASS}
      >
        Perfil
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <EscapeToClose onEscape={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-52 rounded-xl bg-card border border-border shadow-lg p-1.5 z-50">
            <button type="button" onClick={pick(onNew)} className={ITEM}>
              <Plus className="w-3.5 h-3.5" /> Novo
            </button>
            <button type="button" onClick={pick(onDuplicate)} disabled={!activeProfile} className={ITEM}>
              <Copy className="w-3.5 h-3.5" /> Duplicar
            </button>
            <button type="button" onClick={pick(() => importFileInputRef.current?.click())} className={ITEM}>
              <Upload className="w-3.5 h-3.5" /> Importar
            </button>
            <button type="button" onClick={pick(onExport)} disabled={!activeProfile} className={ITEM}>
              <Download className="w-3.5 h-3.5" /> Exportar
            </button>
            <div className="my-1 border-t border-border" />
            <button
              type="button"
              onClick={pick(() => activeProfile && onDelete(activeProfile.id))}
              disabled={!activeProfile || profiles.length <= 1}
              title={profiles.length <= 1 ? 'O único perfil não pode ser excluído' : undefined}
              className={`${ITEM_BASE} text-danger hover:bg-danger/10`}
            >
              <Trash2 className="w-3.5 h-3.5" /> Excluir
            </button>
          </div>
        </>
      )}

      <input type="file" ref={importFileInputRef} accept=".json,application/json" onChange={onImportFileChange} className="hidden" />
    </div>
  );
};
