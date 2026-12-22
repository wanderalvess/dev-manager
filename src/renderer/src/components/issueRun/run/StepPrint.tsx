import React, { useEffect, useRef, useState } from 'react';
import { ImageIcon, X } from 'lucide-react';
import { imageFilesOf } from '../../../utils/evidenceImagePaste';
import { StepImage } from '../../evidence/StepImage';
import { Modal } from '../../ui/Modal';

interface ImageApi {
  getImage: (name: string) => Promise<string | null>;
  saveImage: (name: string, dataUrl: string) => Promise<boolean>;
}

/** Miniatura do print do passo; clicar abre o print grande, com o editor de anotações. */
export const StepPrint: React.FC<ImageApi & { sessionId: string; name: string; label: string; onRemove: () => void }> = ({ sessionId, name, label, getImage, saveImage, onRemove }) => {
  const [src, setSrc] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    void getImage(name).then((url) => alive && setSrc(url));
    return () => {
      alive = false;
    };
  }, [getImage, name]);

  return (
    <div className="relative w-28 h-[72px] shrink-0 group">
      <button type="button" title="Ampliar o print" aria-label={`Ampliar o print do ${label}`} className="w-full h-full rounded-[10px] border border-border bg-muted overflow-hidden cursor-zoom-in flex items-center justify-center" onClick={() => setOpen(true)}>
        {src ? <img src={src} alt={name} className="w-full h-full object-cover" /> : <ImageIcon className="w-5 h-5 text-muted-foreground" />}
      </button>
      <button
        type="button"
        title="Remover o print"
        aria-label={`Remover o print do ${label}`}
        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-card border border-border text-muted-foreground hover:text-danger flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
        onClick={onRemove}
      >
        <X className="w-3 h-3" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} size="xl" title={`Print do ${label}`}>
        <StepImage name={name} sessionId={sessionId} getImage={getImage} saveImage={saveImage} />
      </Modal>
    </div>
  );
};

/** Área tracejada do passo sem print: clicar escolhe um arquivo; Ctrl+V e arrastar também funcionam (a página cuida do Ctrl+V). */
export const PrintDropSlot: React.FC<{ label: string; selected: boolean; onFile: (file: Blob) => void }> = ({ label, selected, onFile }) => {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`Escolher ou colar print no ${label}`}
        className={`w-28 h-[72px] shrink-0 rounded-[10px] border border-dashed flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer transition-colors ${over || selected ? 'border-primary text-primary bg-primary/5' : 'border-border text-muted-foreground hover:bg-muted'}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const [file] = imageFilesOf(e.dataTransfer);
          if (file) onFile(file);
        }}
      >
        <ImageIcon className="w-4 h-4" />
        <span className="leading-tight text-center">Escolher ou colar print</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
};
