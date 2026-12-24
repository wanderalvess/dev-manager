import React from 'react';
import { X, DownloadCloud } from 'lucide-react';
import { settingsPath } from '../../utils/settingsPath';

interface CcwModalHeaderProps {
  appPath: string;
  onClose: () => void;
  /** Lote em andamento: fechar perderia o progresso na tela. */
  closeBlocked?: boolean;
}

export const CcwModalHeader: React.FC<CcwModalHeaderProps> = ({ appPath, onClose, closeBlocked = false }) => (
  <div className="flex items-center justify-between px-4 py-3 border-b border-border/80 bg-card/80 backdrop-blur-xs">
    <div className="flex items-center gap-2.5">
      <DownloadCloud className="w-5 h-5 text-muted-foreground shrink-0" />
      <div>
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-foreground tracking-tight">
            Baixar e atualizar rotinas
          </h3>
        </div>
        <p className="text-2xs text-muted-foreground font-mono mt-0.5 flex items-center gap-1.5">
          <span className={`inline-block w-1.5 h-1.5 rounded-full ${appPath ? 'bg-success' : 'bg-warning'}`} />
          <span>Destino:</span>
          {appPath ? (
            <span className="text-foreground font-semibold font-mono">{appPath}</span>
          ) : (
            <span className="text-warning font-semibold">pasta das rotinas não configurada ({settingsPath('routines')})</span>
          )}
        </p>
      </div>
    </div>
    <button
      type="button"
      onClick={onClose}
      disabled={closeBlocked}
      className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      title={closeBlocked ? 'Aguarde a operação terminar' : 'Fechar'}
      aria-label="Fechar"
    >
      <X className="w-4 h-4" />
    </button>
  </div>
);
