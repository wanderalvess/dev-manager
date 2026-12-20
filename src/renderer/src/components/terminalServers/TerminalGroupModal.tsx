import React, { useState } from 'react';
import { Modal } from '../ui/Modal';

interface TerminalGroupModalProps {
  open: boolean;
  /** Grupo sendo renomeado; ausente = grupo novo. */
  group?: { id: string; name: string };
  onClose: () => void;
  onSave: (group: { id?: string; name: string }) => Promise<boolean>;
}

/** Nome do grupo de servidores (novo ou renomeado). */
export const TerminalGroupModal: React.FC<TerminalGroupModalProps> = ({ open, group, onClose, onSave }) => {
  const [name, setName] = useState(group?.name ?? '');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    const ok = await onSave({ id: group?.id, name });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={group ? 'Renomear grupo' : 'Novo grupo'}
      closeOnEscape={false}
      closeOnBackdrop={false}
      footer={
        <>
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-xl text-xs font-bold border border-border hover:bg-muted cursor-pointer">
            Cancelar
          </button>
          <button
            type="submit"
            form="terminal-group-form"
            disabled={!name.trim() || saving}
            className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Salvar
          </button>
        </>
      }
    >
      <form id="terminal-group-form" onSubmit={submit} className="space-y-1.5">
        <label htmlFor="terminal-group-name" className="text-xs font-bold text-foreground">
          Nome do grupo
        </label>
        <input
          id="terminal-group-name"
          autoFocus
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex: Homologação 38"
          className="w-full bg-card border border-input rounded-[10px] px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
        />
      </form>
    </Modal>
  );
};
