import React, { useRef, useState } from 'react';
import { FileUp, Loader2 } from 'lucide-react';

interface ImportFilePickerProps {
  isReading: boolean;
  onChoose: (file: File) => void;
  /** Com um arquivo já lido: só o botão de trocar, sem a área de arrastar. */
  compact?: boolean;
}

export const ImportFilePicker: React.FC<ImportFilePickerProps> = ({ isReading, onChoose, compact = false }) => {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const Icon = isReading ? Loader2 : FileUp;

  const button = (
    <button
      type="button"
      data-autofocus={compact ? undefined : true}
      disabled={isReading}
      onClick={() => input.current?.click()}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-60 cursor-pointer"
    >
      <Icon className={`w-3.5 h-3.5 ${isReading ? 'animate-spin' : ''}`} />
      {isReading ? 'Lendo...' : compact ? 'Trocar arquivo' : 'Escolher arquivo'}
    </button>
  );
  const picker = (
    <input
      ref={input}
      type="file"
      accept=".csv,.txt,.tsv,.xlsx,.xlsm"
      className="hidden"
      aria-label="Arquivo para importar"
      onChange={(e) => {
        const file = e.target.files?.[0];
        // Limpa para o mesmo arquivo, corrigido, poder ser escolhido de novo
        e.target.value = '';
        if (file) onChoose(file);
      }}
    />
  );
  if (compact) {
    return (
      <>
        {button}
        {picker}
      </>
    );
  }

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
        const file = e.dataTransfer.files[0];
        if (file && !isReading) onChoose(file);
      }}
      className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${over ? 'border-primary bg-primary/5' : 'border-border bg-card'}`}
    >
      <p className="text-sm font-semibold text-foreground">Arraste um arquivo .csv ou .xlsx para cá</p>
      <p className="max-w-lg text-xs text-muted-foreground">O arquivo é lido nesta tela. Nada vai para o banco antes de você conferir e confirmar.</p>
      {button}
      {picker}
    </div>
  );
};
