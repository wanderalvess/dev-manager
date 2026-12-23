import React, { useState } from 'react';
import { FileUp, FolderOpen } from 'lucide-react';
import { BUTTON_CLASS } from '../Section';

interface LogPickerProps {
  onChooseFiles: () => void;
  onChooseFolder: () => void;
  onDrop: (files: File[]) => void;
}

export const LogPicker: React.FC<LogPickerProps> = ({ onChooseFiles, onChooseFolder, onDrop }) => {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onDrop([...e.dataTransfer.files]);
      }}
      className={`rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${over ? 'border-primary bg-primary/5' : 'border-border bg-card'}`}
    >
      <p className="text-sm font-semibold text-foreground">Arraste os arquivos .mht para cá</p>
      <p className="text-xs text-muted-foreground mt-1">Um log mostra o resultado daquela execução. Dois ou mais mostram também o que mudou entre elas.</p>
      <div className="flex flex-wrap justify-center gap-2 mt-4">
        <button type="button" onClick={onChooseFiles} className={BUTTON_CLASS}>
          <FileUp className="w-3.5 h-3.5" /> Escolher arquivos
        </button>
        <button type="button" onClick={onChooseFolder} className={BUTTON_CLASS}>
          <FolderOpen className="w-3.5 h-3.5" /> Escolher uma pasta
        </button>
      </div>
    </div>
  );
};
