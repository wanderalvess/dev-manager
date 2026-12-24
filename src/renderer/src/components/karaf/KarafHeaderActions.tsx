import React, { useState } from 'react';
import { EscapeToClose } from '../ui/EscapeToClose';
import {
  AppWindow,
  RotateCw,
  Square,
  Play,
  Terminal,
  Download,
  ChevronDown,
  FileCode,
  FileSpreadsheet,
  Camera,
  Layers,
  History,
  UploadCloud
} from 'lucide-react';
import { KarafContainerStatus } from '../../utils/karafBundleUtils';

export interface KarafHeaderActionsProps {
  karafStatus: KarafContainerStatus;
  /** Porta de debug configurada; `null` enquanto não foi lida. */
  debugPort: number | null;
  snapshotsCount: number;
  isLoading: boolean;
  isStartingKaraf: boolean;
  isStoppingKaraf: boolean;
  onStartKaraf: () => void;
  onStartKarafInWindow: () => void;
  onStopKaraf: () => void;
  onExportBundles: (format: 'json' | 'csv') => void;
  onOpenLog: () => void;
  onOpenSnapshots: () => void;
  onOpenFeatures: () => void;
  onOpenDeployHistory: () => void;
  onOpenInstall: () => void;
  onRefresh: () => void;
}

const BUTTON_CLASS =
  'h-[30px] px-3 py-1.5 rounded-md font-medium text-xs flex items-center space-x-1.5 transition-colors bg-card hover:bg-muted border border-border text-foreground cursor-pointer shadow-2xs disabled:opacity-50';

export const KarafHeaderActions: React.FC<KarafHeaderActionsProps> = ({
  karafStatus,
  debugPort,
  snapshotsCount,
  isLoading,
  isStartingKaraf,
  isStoppingKaraf,
  onStartKaraf,
  onStartKarafInWindow,
  onStopKaraf,
  onExportBundles,
  onOpenLog,
  onOpenSnapshots,
  onOpenFeatures,
  onOpenDeployHistory,
  onOpenInstall,
  onRefresh
}) => {
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  // As duas formas sobem com debug; muda só onde a saída aparece.
  const debugHint = debugPort ? `, com debug na porta ${debugPort}` : ', com debug';

  return (
    <div className="flex items-center flex-wrap gap-1.5 ml-auto">
      {karafStatus === 'ONLINE' ? (
        <button
          type="button"
          onClick={onStopKaraf}
          disabled={isStoppingKaraf}
          className="h-[30px] px-3 py-1.5 rounded-md font-medium text-xs flex items-center space-x-1.5 transition-colors bg-card hover:bg-danger/10 border border-border hover:border-danger/30 text-danger cursor-pointer shadow-2xs disabled:opacity-50"
        >
          {isStoppingKaraf ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Square className="w-3.5 h-3.5 fill-current" />}
          <span>{isStoppingKaraf ? 'Parando…' : 'Parar Karaf'}</span>
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={onStartKaraf}
            disabled={isStartingKaraf}
            className="h-[30px] px-3 py-1.5 rounded-md font-semibold text-xs flex items-center space-x-1.5 transition-colors bg-success hover:bg-success/90 text-background cursor-pointer shadow-2xs disabled:opacity-50"
            title={`Inicia no console do Hub${debugHint}`}
          >
            {isStartingKaraf ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{isStartingKaraf ? 'Iniciando…' : 'Iniciar Karaf'}</span>
          </button>
          {!isStartingKaraf && (
            <button
              type="button"
              onClick={onStartKarafInWindow}
              className={BUTTON_CLASS}
              title={`Inicia numa janela de terminal separada${debugHint}`}
            >
              <AppWindow className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Iniciar em outra janela</span>
            </button>
          )}
        </>
      )}

      {/* Exportar Inventário */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsExportMenuOpen((prev) => !prev)}
          className={BUTTON_CLASS}
          title="Exportar os bundles que o filtro mostra"
        >
          <Download className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="hidden sm:inline">Exportar</span>
          <ChevronDown className="w-3 h-3 text-muted-foreground" />
        </button>
        {isExportMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setIsExportMenuOpen(false)}
            />
            <EscapeToClose onEscape={() => setIsExportMenuOpen(false)} />
            <div className="absolute right-0 mt-1 w-44 bg-card border border-border rounded-lg shadow-xl z-40 py-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setIsExportMenuOpen(false);
                  onExportBundles('json');
                }}
                className="w-full text-left px-3 py-2 text-foreground hover:bg-muted flex items-center gap-2 cursor-pointer font-mono"
              >
                <FileCode className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Exportar JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsExportMenuOpen(false);
                  onExportBundles('csv');
                }}
                className="w-full text-left px-3 py-2 text-foreground hover:bg-muted flex items-center gap-2 cursor-pointer font-mono"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Exportar CSV</span>
              </button>
            </div>
          </>
        )}
      </div>

      <button type="button" onClick={onOpenLog} className={BUTTON_CLASS} title="Ver o log interno do Karaf (log:display)">
        <Terminal className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="hidden sm:inline">Log do Karaf</span>
      </button>

      <button
        type="button"
        onClick={onOpenSnapshots}
        className={BUTTON_CLASS}
        title="Salvar a lista atual de bundles e comparar com uma salva antes"
      >
        <Camera className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="hidden sm:inline">Snapshots</span>
        {snapshotsCount > 0 && (
          <span className="bg-muted text-foreground text-2xs px-1.5 py-0.2 rounded font-mono font-semibold border border-border/60">
            {snapshotsCount}
          </span>
        )}
      </button>

      <button type="button" onClick={onOpenFeatures} className={BUTTON_CLASS} title="Instalar e desinstalar features do Karaf">
        <Layers className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="hidden sm:inline">Features</span>
      </button>

      <button type="button" onClick={onOpenDeployHistory} className={BUTTON_CLASS} title="Ver os deploys já feitos no Karaf">
        <History className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="hidden sm:inline">Histórico</span>
      </button>

      <button
        type="button"
        onClick={onOpenInstall}
        className="h-[30px] px-3.5 py-1.5 rounded-md font-semibold text-xs flex items-center space-x-1.5 transition-colors bg-primary text-primary-foreground hover:bg-primary/90 shadow-2xs cursor-pointer"
      >
        <UploadCloud className="w-3.5 h-3.5" />
        <span>Instalar bundle</span>
      </button>

      <button
        type="button"
        onClick={onRefresh}
        disabled={isLoading}
        className="h-[30px] w-[30px] flex items-center justify-center bg-card hover:bg-muted border border-border rounded-md text-muted-foreground hover:text-foreground transition disabled:opacity-50 cursor-pointer shadow-2xs"
        title="Atualizar lista de bundles" aria-label="Atualizar lista de bundles"
      >
        <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-primary' : ''}`} />
      </button>
    </div>
  );
};
