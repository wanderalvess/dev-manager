import React, { useState } from 'react';
import { Boxes, X } from 'lucide-react';
import { Routine801Area } from './routine801/Routine801Area';
import { Modal } from './ui/Modal';

interface Routine801CatalogModalProps {
  onClose: () => void;
  /** WTA de quem abriu: não usa o servidor nem o Karaf das Configurações, que podem ser de outro ambiente. */
  target: { serverUrl: string; search: string };
}

/** Serviços da 801 numa janela, para o Assistente do ambiente. Na tela, a mesma área fica em Rotinas. */
export const Routine801CatalogModal: React.FC<Routine801CatalogModalProps> = ({ onClose, target }) => {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open
      onClose={onClose}
      bare
      panelClassName="flex flex-col gap-3 w-full max-w-[1500px] h-[92vh] p-4 bg-background text-foreground border border-border rounded-xl shadow-lg overflow-hidden"
      closeOnBackdrop={false}
      dismissible={!busy}
    >
      <div className="flex items-center gap-2.5">
        <Boxes className="w-5 h-5 text-primary" />
        <h2 className="text-base font-semibold">Serviços da 801</h2>
        <span className="font-mono text-xs text-muted-foreground">{target.serverUrl}</span>
        <button type="button" onClick={onClose} disabled={busy} aria-label="Fechar" className="ml-auto p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer disabled:opacity-40">
          <X className="w-4 h-4" />
        </button>
      </div>
      <Routine801Area open target={target} onBusyChange={setBusy} />
    </Modal>
  );
};
